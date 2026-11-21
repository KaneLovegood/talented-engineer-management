import { randomBytes, randomInt } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { compare, hash } from 'bcrypt';
import type { Connection, Model } from 'mongoose';
import nodemailer from 'nodemailer';

import { MailerService } from '../notifications/mailer.service';
import { type FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { type MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
import {
  type SystemConfigDocument,
  SystemConfigEntity,
} from '../system-config/schemas/system-config.schema';
import type { ResendStudentRegistrationOtpDto } from './dto/resend-student-registration-otp.dto';
import type { StudentRegisterDto } from './dto/student-register.dto';
import type { VerifyStudentRegistrationDto } from './dto/verify-student-registration.dto';
import { type AuthUserDocument, AuthUserEntity } from './schemas/auth-user.schema';
import { type StudentDocument, StudentEntity } from './schemas/student.schema';
import { generateStudentEmail } from './student-email.util';
import {
  type PendingStudentRegistration,
  StudentRegistrationStore,
} from './student-registration.store';
import { sanitizeFullName } from './utils/name-sanitizer.util';

const BASE_ENTRY_YEAR = 2022;
const BASE_COHORT = 18;
const OTP_ATTEMPT_LIMIT = 5;

@Injectable()
export class StudentRegistrationService {
  private readonly logger = new Logger(StudentRegistrationService.name);
  private readonly smtpUrl: string | undefined;
  private readonly smtpFrom: string;

  constructor(
    private readonly store: StudentRegistrationStore,
    private readonly configService: ConfigService,
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AuthUserEntity.name) private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(StudentEntity.name) private readonly studentModel: Model<StudentDocument>,
    @InjectModel(MajorEntity.name) private readonly majorModel: Model<MajorDocument>,
    @InjectModel(FacultyEntity.name) private readonly facultyModel: Model<FacultyDocument>,
    @Optional()
    @InjectModel(SystemConfigEntity.name)
    private readonly systemConfigModel?: Model<SystemConfigDocument>,
    @Optional()
    private readonly mailerService?: MailerService,
  ) {
    this.smtpUrl =
      this.configService.get<string>('SMTP_URL') ??
      'smtp://kstn.fit%40iuh.edu.vn:flgyshgjftbbblds@smtp.office365.com:587';
    this.smtpFrom = this.configService.get<string>('SMTP_FROM') ?? 'KSTN IUH <kstn.fit@iuh.edu.vn>';
  }

  async listMajors(): Promise<
    Array<{ id: string; code: string; facultyCode: string; facultyName: string; name: string }>
  > {
    const [faculties, majors] = await Promise.all([
      this.facultyModel.find({ isActive: true }).exec(),
      this.majorModel.find({ isActive: true }).sort({ facultyCode: 1, name: 1 }).exec(),
    ]);
    const facultyMap = new Map(faculties.map((f) => [f.code, f.name]));
    return majors.map((major) => ({
      id: major._id.toString(),
      code: major.code,
      facultyCode: major.facultyCode,
      facultyName:
        facultyMap.get(major.facultyCode) ||
        (major.facultyCode === 'FIT' ? 'Khoa Công nghệ Thông tin' : major.facultyCode),
      name: major.name,
    }));
  }

  async register(
    dto: StudentRegisterDto,
  ): Promise<{ registrationToken: string; email: string; cohort: string }> {
    const studentCode = dto.studentCode.trim();
    const fullName = sanitizeFullName(dto.fullName);
    if (!fullName || fullName.length < 2) {
      throw new BadRequestException('Họ và tên không hợp lệ.');
    }
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Mật khẩu xác nhận không khớp.');
    }

    const providedEmail = (dto.institutionalEmail || dto.email)?.trim();
    if (providedEmail && !/^[^@\s]+@(student|sv)\.iuh\.edu\.vn$/i.test(providedEmail)) {
      throw new BadRequestException(
        'Email phải thuộc tên miền @student.iuh.edu.vn hoặc @sv.iuh.edu.vn.',
      );
    }

    const majorIdOrCode = dto.majorId?.trim() || dto.majorCode?.trim().toUpperCase() || '';
    if (!majorIdOrCode) {
      throw new BadRequestException('Vui lòng chọn ngành học.');
    }
    const majorOrConditions: Array<Record<string, unknown>> = [
      { code: majorIdOrCode.toUpperCase() },
    ];
    // Backward-compatible alias: legacy callers send a Mongo ObjectId in `majorId`.
    if (/^[0-9a-fA-F]{24}$/.test(majorIdOrCode)) {
      majorOrConditions.push({ _id: majorIdOrCode });
    }
    const [major, existingUser, existingStudent] = await Promise.all([
      this.majorModel.findOne({ $or: majorOrConditions, isActive: true }).exec(),
      this.authUserModel.exists({ institutionalCode: studentCode }),
      this.studentModel.exists({ studentCode }),
    ]);
    if (!major) {
      throw new NotFoundException('Ngành học không tồn tại hoặc đã bị vô hiệu hóa.');
    }
    if (existingUser || existingStudent) {
      throw new ConflictException('Mã số sinh viên này đã được đăng ký tài khoản.');
    }

    const email = generateStudentEmail(studentCode, fullName);
    if (await this.authUserModel.exists({ institutionalEmail: email })) {
      throw new ConflictException('Email sinh viên này đã được đăng ký tài khoản.');
    }
    if (!(await this.store.reserveHourlyEmail(studentCode))) {
      throw this.tooManyRequests('Bạn đã đạt giới hạn nhận mã OTP. Vui lòng thử lại sau 1 giờ.');
    }

    const rawCohort = dto.cohort?.trim() || '';
    const cohortDigits = rawCohort.replace(/^K/i, '');
    const cohort = cohortDigits ? `K${cohortDigits}` : this.calculateCohort(studentCode);

    const token = randomBytes(32).toString('base64url');
    const registration: PendingStudentRegistration = {
      cohort,
      email,
      facultyCode: major.facultyCode,
      fullName,
      majorCode: major.code,
      majorId: major._id.toString(),
      passwordHash: await hash(dto.password, 12),
      specialization: dto.specialization?.trim() || major.name,
      studentCode,
    };

    try {
      await this.store.createPending(token, registration);
      await this.issueOtp(token, registration);
    } catch (error) {
      await this.store.clear(token);
      await this.store.releaseHourlyEmail(studentCode);
      throw error;
    }

    return { registrationToken: token, email, cohort: registration.cohort };
  }

  async verify(dto: VerifyStudentRegistrationDto): Promise<void> {
    const registration = await this.requirePending(dto.registrationToken);
    const otpHash = await this.store.getOtp(dto.registrationToken);
    if (!otpHash) {
      throw new BadRequestException('OTP has expired. Please register again.');
    }

    if (!(await compare(dto.otp, otpHash))) {
      const attempts = await this.store.incrementAttempts(dto.registrationToken);
      if (attempts >= OTP_ATTEMPT_LIMIT) {
        await this.store.clear(dto.registrationToken);
        throw new BadRequestException('OTP attempt limit reached. Please register again.');
      }
      throw new BadRequestException(
        `Invalid OTP. ${OTP_ATTEMPT_LIMIT - attempts} attempts remaining.`,
      );
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const [user] = await this.authUserModel.create(
          [
            {
              facultyCodes: [registration.facultyCode],
              institutionalCode: registration.studentCode,
              institutionalEmail: registration.email,
              majorCodes: [registration.majorCode],
              name: registration.fullName,
              passwordHash: registration.passwordHash,
              role: 'STUDENT',
              status: 'ACTIVE',
            },
          ],
          { session },
        );
        await this.studentModel.create(
          [
            {
              accountId: user._id.toString(),
              cohort: registration.cohort,
              fullName: registration.fullName,
              majorId: registration.majorId,
              specialization: registration.specialization,
              studentCode: registration.studentCode,
            },
          ],
          { session },
        );
      });
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException('Tài khoản sinh viên này đã được đăng ký.');
      }
      throw error;
    } finally {
      await session.endSession();
    }

    await this.store.clear(dto.registrationToken);
  }

  async resendOtp(dto: ResendStudentRegistrationOtpDto): Promise<void> {
    const registration = await this.requirePending(dto.registrationToken);
    if (!(await this.store.setResendCooldown(dto.registrationToken))) {
      throw this.tooManyRequests('Please wait 60 seconds before requesting another OTP.');
    }
    if (!(await this.store.reserveHourlyEmail(registration.studentCode))) {
      throw this.tooManyRequests('OTP request limit reached. Please try again in one hour.');
    }
    try {
      await this.issueOtp(dto.registrationToken, registration);
    } catch (error) {
      await this.store.releaseHourlyEmail(registration.studentCode);
      throw error;
    }
  }

  private async getSmtpTransporter(): Promise<{
    transporter: nodemailer.Transporter;
    from: string;
  }> {
    if (this.systemConfigModel) {
      try {
        const config = await this.systemConfigModel.findOne().exec();
        if (config?.smtpHost?.trim()) {
          const host = config.smtpHost.trim();
          const port = config.smtpPort || 587;
          const secure = Boolean(config.smtpSecure);
          const user = config.smtpUser?.trim();
          const pass = config.smtpPassword || '';
          const fromEmail = config.smtpFromEmail?.trim() || user || 'kstn.fit@iuh.edu.vn';
          const fromName = config.smtpFromName?.trim() || config.shortName || 'KSTN IUH';
          return {
            from: `"${fromName}" <${fromEmail}>`,
            transporter: nodemailer.createTransport({
              auth: user ? { user, pass } : undefined,
              host,
              port,
              secure,
            }),
          };
        }
      } catch {
        // Fallback
      }
    }

    const smtpUrl =
      this.configService.get<string>('SMTP_URL') ||
      this.smtpUrl ||
      'smtp://kstn.fit%40iuh.edu.vn:flgyshgjftbbblds@smtp.office365.com:587';
    const smtpFrom =
      this.configService.get<string>('SMTP_FROM') ||
      this.smtpFrom ||
      'KSTN IUH <kstn.fit@iuh.edu.vn>';

    return {
      from: smtpFrom,
      transporter: nodemailer.createTransport(smtpUrl),
    };
  }

  private async issueOtp(token: string, registration: PendingStudentRegistration): Promise<void> {
    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(`[DEV MODE] Generated OTP for ${registration.email}: ${otp}`);
    }

    try {
      if (this.mailerService) {
        await this.mailerService.sendMail({
          html: `<p>Xin chào ${this.escapeHtml(registration.fullName)},</p><p>Mã OTP xác thực đăng ký tài khoản của bạn là:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${otp}</p><p>Mã có hiệu lực trong 5 phút. Nếu bạn không thực hiện đăng ký, vui lòng bỏ qua email này.</p>`,
          subject: 'Mã OTP xác thực đăng ký tài khoản KSTN',
          text: `Xin chào ${registration.fullName},\n\nMã OTP xác thực đăng ký tài khoản của bạn là: ${otp}\n\nMã có hiệu lực trong 5 phút.`,
          to: registration.email,
        });
        await this.store.saveOtp(token, await hash(otp, 12));
        return;
      }

      const { from, transporter } = await this.getSmtpTransporter();
      await transporter.sendMail({
        from,
        html: `<p>Xin chào ${this.escapeHtml(registration.fullName)},</p><p>Mã OTP xác thực đăng ký tài khoản của bạn là:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px">${otp}</p><p>Mã có hiệu lực trong 5 phút. Nếu bạn không thực hiện đăng ký, vui lòng bỏ qua email này.</p>`,
        subject: 'Mã OTP xác thực đăng ký tài khoản KSTN',
        text: `Xin chào ${registration.fullName},\n\nMã OTP xác thực đăng ký tài khoản của bạn là: ${otp}\n\nMã có hiệu lực trong 5 phút.`,
        to: registration.email,
      });
      // Replacing the stored hash after mail delivery makes every prior OTP invalid.
      await this.store.saveOtp(token, await hash(otp, 12));
    } catch (error) {
      this.logger.error('Failed to send OTP email', error instanceof Error ? error.stack : error);
      throw new ServiceUnavailableException('Unable to send OTP email. Please try again later.');
    }
  }

  private async requirePending(token: string): Promise<PendingStudentRegistration> {
    const registration = await this.store.getPending(token);
    if (!registration) {
      throw new BadRequestException('Registration has expired. Please register again.');
    }
    return registration;
  }

  private calculateCohort(studentCode: string): string {
    const trimmed = studentCode.trim();
    const entryYearPrefix = Number.parseInt(trimmed.slice(0, 2), 10);
    if (trimmed.length < 2 || Number.isNaN(entryYearPrefix)) {
      throw new BadRequestException('Mã số sinh viên không hợp lệ để xác định khóa.');
    }
    const entryYear = 2000 + entryYearPrefix;
    return `K${BASE_COHORT + (entryYear - BASE_ENTRY_YEAR)}`;
  }

  private escapeHtml(value: string): string {
    return value.replace(
      /[&<>'"]/g,
      (character) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          "'": '&#39;',
          '"': '&quot;',
        })[character] ?? character,
    );
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11_000;
  }

  private tooManyRequests(message: string): HttpException {
    return new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
  }
}
