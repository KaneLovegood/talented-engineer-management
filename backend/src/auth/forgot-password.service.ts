import { randomBytes, randomInt } from 'node:crypto';

import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { compare, hash } from 'bcrypt';
import type { Model } from 'mongoose';
import nodemailer from 'nodemailer';

import { MailerService } from '../notifications/mailer.service';
import {
  type SystemConfigDocument,
  SystemConfigEntity,
} from '../system-config/schemas/system-config.schema';
import type { ResendForgotPasswordOtpDto } from './dto/resend-forgot-password-otp.dto';
import type { ResetForgotPasswordDto } from './dto/reset-forgot-password.dto';
import type { VerifyForgotPasswordOtpDto } from './dto/verify-forgot-password-otp.dto';
import type { VerifyStudentForgotPasswordDto } from './dto/verify-student-forgot-password.dto';
import { ForgotPasswordStore, type PendingForgotPassword } from './forgot-password.store';
import { AuthSessionsRepository } from './repositories/auth-sessions.repository';
import { type AuthUserDocument, AuthUserEntity } from './schemas/auth-user.schema';
import { type StudentDocument, StudentEntity } from './schemas/student.schema';

const OTP_ATTEMPT_LIMIT = 5;
const NEUTRAL_FORGOT_PASSWORD_MESSAGE =
  'Nếu thông tin chính xác, mã xác nhận OTP đã được gửi về email của bạn.';

@Injectable()
export class ForgotPasswordService {
  private readonly logger = new Logger(ForgotPasswordService.name);

  constructor(
    private readonly store: ForgotPasswordStore,
    private readonly configService: ConfigService,
    private readonly authSessionsRepository: AuthSessionsRepository,
    @InjectModel(AuthUserEntity.name) private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(StudentEntity.name) private readonly studentModel: Model<StudentDocument>,
    @Optional()
    @InjectModel(SystemConfigEntity.name)
    private readonly systemConfigModel?: Model<SystemConfigDocument>,
    @Optional()
    private readonly mailerService?: MailerService,
  ) {}

  async verifyStudentAndSendOtp(
    dto: VerifyStudentForgotPasswordDto,
  ): Promise<{ email: string; message: string; resetToken: string }> {
    const rawStudentCode = dto.studentCode.trim();
    const normalizedCode = rawStudentCode.toLowerCase();
    const normalizedEmail = dto.email.trim().toLowerCase();
    const inputName = this.normalizeName(dto.fullName);

    let user = await this.authUserModel
      .findOne({ institutionalCode: normalizedCode })
      .select('+passwordHash')
      .exec();

    let studentProfile: StudentDocument | null = null;

    if (!user) {
      studentProfile = await this.studentModel
        .findOne({ studentCode: { $regex: new RegExp(`^${rawStudentCode}$`, 'i') } })
        .exec();

      if (studentProfile) {
        user = await this.authUserModel
          .findById(studentProfile.accountId)
          .select('+passwordHash')
          .exec();
      }
    } else {
      studentProfile = await this.studentModel.findOne({ accountId: user._id.toString() }).exec();
    }

    const userName = user ? this.normalizeName(user.name) : '';
    const profileName = studentProfile ? this.normalizeName(studentProfile.fullName) : '';
    const nameMatches = userName === inputName || profileName === inputName;
    const emailMatches = user && user.institutionalEmail.trim().toLowerCase() === normalizedEmail;
    const isValid = Boolean(user && user.status !== 'DISABLED' && emailMatches && nameMatches);

    const resetToken = randomBytes(32).toString('base64url');

    // Anti User Enumeration: return neutral response even when info does not match
    if (!isValid || !user) {
      const rejectReasons: string[] = [];
      if (!user) {
        rejectReasons.push('user_not_found');
      } else {
        if (user.status === 'DISABLED') {
          rejectReasons.push('account_disabled');
        }
        if (!emailMatches) {
          rejectReasons.push('email_mismatch');
        }
        if (!nameMatches) {
          rejectReasons.push('name_mismatch');
        }
      }
      this.logger.warn(
        `[ForgotPassword] Student verification rejected for code="${rawStudentCode}", email="${normalizedEmail}" (reasons=${rejectReasons.join(',')}). Returning neutral response.`,
      );
      const dummyOtpHash = await hash(randomBytes(32).toString('hex'), 12);
      const dummyPending: PendingForgotPassword = {
        attempts: 0,
        createdAt: Date.now(),
        email: normalizedEmail,
        fullName: dto.fullName.trim(),
        otpHash: dummyOtpHash,
        studentCode: normalizedCode,
        userId: '',
        verified: false,
      };
      await this.store.createPending(resetToken, dummyPending, 300);
      return {
        email: normalizedEmail,
        message: NEUTRAL_FORGOT_PASSWORD_MESSAGE,
        resetToken,
      };
    }

    if (!(await this.store.reserveHourlyEmail(normalizedCode))) {
      throw new HttpException(
        'Bạn đã đạt giới hạn yêu cầu gửi mã OTP (tối đa 5 lần/giờ). Vui lòng thử lại sau 1 giờ.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const otpHash = await hash(otp, 12);

    const pending: PendingForgotPassword = {
      attempts: 0,
      createdAt: Date.now(),
      email: user.institutionalEmail,
      fullName: user.name,
      otpHash,
      studentCode: user.institutionalCode,
      userId: user._id.toString(),
      verified: false,
    };

    await this.store.createPending(resetToken, pending, 300);

    try {
      await this.sendOtpEmail(user.institutionalEmail, user.name, otp);
    } catch (error) {
      if (process.env.NODE_ENV === 'production') {
        await this.store.deletePending(resetToken);
        await this.store.releaseHourlyEmail(normalizedCode);
        throw error;
      }
      this.logger.warn(
        `Failed to send email in dev mode, but OTP is preserved for testing: ${otp}`,
      );
    }

    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(
        `[DEV MODE] Generated forgot password OTP for ${user.institutionalEmail}: ${otp}`,
      );
    }

    return {
      email: user.institutionalEmail,
      message: NEUTRAL_FORGOT_PASSWORD_MESSAGE,
      resetToken,
    };
  }

  async verifyOtp(
    dto: VerifyForgotPasswordOtpDto,
  ): Promise<{ resetToken: string; success: boolean }> {
    const pending = await this.store.getPending(dto.resetToken);
    if (!pending) {
      throw new BadRequestException(
        'Yêu cầu đặt lại mật khẩu đã hết hạn hoặc không tồn tại. Vui lòng thực hiện lại từ đầu.',
      );
    }

    if (pending.verified) {
      return { resetToken: dto.resetToken, success: true };
    }

    if (!pending.userId) {
      const attempts = await this.store.incrementAttempts(dto.resetToken);
      if (attempts >= OTP_ATTEMPT_LIMIT) {
        await this.store.deletePending(dto.resetToken);
        throw new BadRequestException(
          'Bạn đã nhập sai mã OTP quá 5 lần. Yêu cầu đặt lại mật khẩu đã bị hủy.',
        );
      }
      throw new BadRequestException(
        `Mã OTP không chính xác. Bạn còn ${OTP_ATTEMPT_LIMIT - attempts} lần thử.`,
      );
    }

    const isMatch = await compare(dto.otp, pending.otpHash);
    if (!isMatch) {
      const attempts = await this.store.incrementAttempts(dto.resetToken);
      if (attempts >= OTP_ATTEMPT_LIMIT) {
        await this.store.deletePending(dto.resetToken);
        throw new BadRequestException(
          'Bạn đã nhập sai mã OTP quá 5 lần. Yêu cầu đặt lại mật khẩu đã bị hủy.',
        );
      }
      throw new BadRequestException(
        `Mã OTP không chính xác. Bạn còn ${OTP_ATTEMPT_LIMIT - attempts} lần thử.`,
      );
    }

    // One-time use: invalidates the OTP immediately so it cannot be reused
    await this.store.updatePending(dto.resetToken, { otpHash: '', verified: true }, 900);
    return { resetToken: dto.resetToken, success: true };
  }

  async resendOtp(dto: ResendForgotPasswordOtpDto): Promise<{ success: boolean }> {
    const pending = await this.store.getPending(dto.resetToken);
    if (!pending) {
      throw new BadRequestException(
        'Yêu cầu đặt lại mật khẩu đã hết hạn. Vui lòng thực hiện lại từ đầu.',
      );
    }

    if (pending.verified) {
      throw new BadRequestException(
        'Mã OTP đã được xác thực thành công. Vui lòng tiến hành đặt lại mật khẩu.',
      );
    }

    if (!(await this.store.setResendCooldown(dto.resetToken))) {
      throw new HttpException(
        'Vui lòng đợi 60 giây trước khi yêu cầu gửi lại mã OTP mới.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (!pending.userId) {
      return { success: true };
    }

    if (!(await this.store.reserveHourlyEmail(pending.studentCode))) {
      throw new HttpException(
        'Bạn đã đạt giới hạn nhận mã OTP trong 1 giờ. Vui lòng thử lại sau.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const newOtp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const newOtpHash = await hash(newOtp, 12);

    await this.store.updatePending(dto.resetToken, { attempts: 0, otpHash: newOtpHash }, 300);

    try {
      await this.sendOtpEmail(pending.email, pending.fullName, newOtp);
    } catch (error) {
      if (process.env.NODE_ENV === 'production') {
        await this.store.releaseHourlyEmail(pending.studentCode);
        throw error;
      }
      this.logger.warn(`Failed to resend email in dev mode, OTP preserved: ${newOtp}`);
    }

    if (process.env.NODE_ENV !== 'production') {
      this.logger.log(`[DEV MODE] Resent forgot password OTP for ${pending.email}: ${newOtp}`);
    }

    return { success: true };
  }

  async resetPassword(dto: ResetForgotPasswordDto): Promise<{ message: string; success: boolean }> {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Mật khẩu xác nhận không khớp.');
    }

    if (dto.password.length < 8) {
      throw new BadRequestException('Mật khẩu phải có ít nhất 8 ký tự.');
    }

    const pending = await this.store.getPending(dto.resetToken);
    if (!pending?.verified || !pending.userId) {
      throw new BadRequestException(
        'Phiên đặt lại mật khẩu không hợp lệ hoặc chưa được xác thực OTP. Vui lòng thực hiện lại.',
      );
    }

    const passwordHash = await hash(dto.password, 12);

    const updated = await this.authUserModel
      .findByIdAndUpdate(pending.userId, { $set: { passwordHash } }, { returnDocument: 'after' })
      .exec();

    if (!updated) {
      throw new NotFoundException('Không tìm thấy tài khoản để cập nhật mật khẩu.');
    }

    await this.authSessionsRepository.revokeAllForUser(pending.userId);
    await this.store.deletePending(dto.resetToken);

    return {
      message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập với mật khẩu mới.',
      success: true,
    };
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
      'smtp://kstn.fit%40iuh.edu.vn:flgyshgjftbbblds@smtp.office365.com:587';
    const smtpFrom =
      this.configService.get<string>('SMTP_FROM') ?? 'KSTN IUH <kstn.fit@iuh.edu.vn>';

    return {
      from: smtpFrom,
      transporter: nodemailer.createTransport(smtpUrl),
    };
  }

  private async sendOtpEmail(to: string, fullName: string, otp: string): Promise<void> {
    const html = `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
  <h2 style="color: #1a428a; margin-top: 0;">Khôi phục mật khẩu KSTN IUH</h2>
  <p>Xin chào <strong>${this.escapeHtml(fullName)}</strong>,</p>
  <p>Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản sinh viên trên <strong>Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM</strong>.</p>
  <p>Mã OTP xác thực của bạn là:</p>
  <div style="text-align: center; margin: 24px 0;">
    <span style="display: inline-block; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #1a428a; background: #f0f4ff; padding: 12px 24px; border-radius: 8px; border: 1px dashed #1a428a;">
      ${otp}
    </span>
  </div>
  <p style="color: #475569; font-size: 14px;">Mã OTP có hiệu lực trong vòng <strong>5 phút</strong>. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.</p>
  <p style="color: #64748b; font-size: 13px; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 12px;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email hoặc liên hệ với Ban quản trị KSTN để được trợ giúp.</p>
</div>`;
    const subject = 'Mã OTP đặt lại mật khẩu - KSTN IUH';
    const text = `Xin chào ${fullName},\n\nMã OTP xác thực đặt lại mật khẩu KSTN của bạn là: ${otp}\n\nMã có hiệu lực trong 5 phút. Vui lòng không chia sẻ mã này cho bất kỳ ai.`;

    try {
      if (this.mailerService) {
        await this.mailerService.sendMail({ html, subject, text, to });
        return;
      }
      const { from, transporter } = await this.getSmtpTransporter();
      await transporter.sendMail({
        from,
        html,
        subject,
        text,
        to,
      });
    } catch (error) {
      this.logger.error('Failed to send OTP email', error instanceof Error ? error.stack : error);
      throw new ServiceUnavailableException(
        'Không thể gửi email OTP lúc này. Vui lòng thử lại sau.',
      );
    }
  }

  private normalizeName(name: string): string {
    return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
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
}
