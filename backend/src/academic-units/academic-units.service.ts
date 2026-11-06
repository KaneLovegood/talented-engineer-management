import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { hash } from 'bcrypt';
import { Model } from 'mongoose';

import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type StudentDocument, StudentEntity } from '../auth/schemas/student.schema';
import { generateStudentEmail } from '../auth/student-email.util';
import { FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
import { AcademicUnitsExcelService } from './academic-units-excel.service';
import type { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';
import type { ListLecturersQueryDto, ListStudentsQueryDto } from './dto/list-query.dto';
import type { CreateMajorDto, UpdateMajorDto } from './dto/major.dto';
import type { CreateStudentDto, ImportStudentRowDto, UpdateStudentDto } from './dto/student.dto';

const DEFAULT_HASH_ROUNDS = 10;

function resolveStudentCohort(
  cohort?: string | null,
  className?: string | null,
  studentCode?: string | null,
): string {
  if (className?.trim()) {
    const match =
      className.match(/(?:DH)?[A-Z]+(\d{2})/i) ||
      className.match(/K(\d+)/i) ||
      className.match(/^(\d{2})/);
    if (match?.[1]) {
      return `K${match[1]}`;
    }
  }
  if (cohort?.trim()) {
    const raw = cohort.trim().toUpperCase();
    const normalized = raw.startsWith('K') ? raw : `K${raw}`;
    if (studentCode?.trim() && /^\d{2}/.test(studentCode.trim())) {
      const yr = parseInt(studentCode.trim().slice(0, 2), 10);
      if (yr >= 15 && yr <= 35 && normalized === `K${yr}`) {
        return `K${yr - 4}`;
      }
    }
    return normalized;
  }
  if (studentCode?.trim()) {
    const prefix = studentCode.trim().slice(0, 2);
    if (/^\d{2}$/.test(prefix)) {
      const yr = parseInt(prefix, 10);
      if (yr >= 15 && yr <= 35) {
        return `K${yr - 4}`;
      }
      return `K${prefix}`;
    }
  }
  return '';
}

@Injectable()
export class AcademicUnitsService {
  constructor(
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(StudentEntity.name)
    private readonly studentModel: Model<StudentDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly excelService: AcademicUnitsExcelService,
  ) {}

  // ---------------- Scope Helpers ----------------
  private isAllScope(user: AuthUser): boolean {
    const allRoles = [
      'SYSTEM_ADMINISTRATOR',
      'SCHOOL_LEADERSHIP',
      'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    ];
    return user.roleCodes.some((r) => allRoles.includes(r));
  }

  private isFacultyScope(user: AuthUser): boolean {
    const facultyRoles = ['FACULTY_ADMINISTRATOR', 'FACULTY_LEADERSHIP_REPRESENTATIVE'];
    return user.roleCodes.some((r) => facultyRoles.includes(r));
  }

  private async assertMajorInScope(user: AuthUser, majorCode: string): Promise<MajorDocument> {
    const major = await this.majorModel.findOne({ code: majorCode.toUpperCase() }).exec();
    if (!major) {
      throw new NotFoundException(`Không tìm thấy ngành có mã ${majorCode}.`);
    }

    if (this.isAllScope(user)) {
      return major;
    }

    if (this.isFacultyScope(user)) {
      if (!user.facultyCodes.includes(major.facultyCode)) {
        throw new ForbiddenException('Bạn không có quyền quản lý ngành thuộc khoa khác.');
      }
      return major;
    }

    if (!user.majorCodes.includes(major.code)) {
      throw new ForbiddenException('Bạn chỉ có quyền quản lý ngành được phân công.');
    }

    return major;
  }

  // ---------------- Faculties (Khoa) ----------------
  async getFaculties(user: AuthUser): Promise<FacultyEntity[]> {
    if (this.isAllScope(user)) {
      return this.facultyModel.find().sort({ code: 1 }).exec();
    }
    if (this.isFacultyScope(user)) {
      return this.facultyModel
        .find({ code: { $in: user.facultyCodes } })
        .sort({ code: 1 })
        .exec();
    }
    const majors = await this.majorModel.find({ code: { $in: user.majorCodes } }).exec();
    const facultyCodes = Array.from(new Set(majors.map((m) => m.facultyCode)));
    return this.facultyModel
      .find({ code: { $in: facultyCodes } })
      .sort({ code: 1 })
      .exec();
  }

  async createFaculty(user: AuthUser, dto: CreateFacultyDto): Promise<FacultyEntity> {
    if (!this.isAllScope(user)) {
      throw new ForbiddenException('Chỉ quản trị viên cấp trường mới có quyền tạo Khoa.');
    }
    const code = dto.code.trim().toUpperCase();
    const existing = await this.facultyModel.findOne({ code }).exec();
    if (existing) {
      throw new ConflictException(`Mã khoa ${code} đã tồn tại.`);
    }
    return this.facultyModel.create({
      code,
      isActive: true,
      name: dto.name.trim(),
    });
  }

  async updateFaculty(user: AuthUser, code: string, dto: UpdateFacultyDto): Promise<FacultyEntity> {
    if (!this.isAllScope(user)) {
      throw new ForbiddenException('Chỉ quản trị viên cấp trường mới có quyền sửa thông tin Khoa.');
    }
    const faculty = await this.facultyModel
      .findOneAndUpdate(
        { code: code.toUpperCase() },
        { $set: { name: dto.name.trim() } },
        { new: true },
      )
      .exec();
    if (!faculty) {
      throw new NotFoundException(`Không tìm thấy khoa ${code}.`);
    }
    return faculty;
  }

  async deleteFaculty(user: AuthUser, code: string): Promise<{ success: boolean }> {
    if (!this.isAllScope(user)) {
      throw new ForbiddenException('Chỉ quản trị viên cấp trường mới có quyền xóa Khoa.');
    }
    const normalizedCode = code.toUpperCase();
    const majorsCount = await this.majorModel
      .countDocuments({ facultyCode: normalizedCode })
      .exec();
    if (majorsCount > 0) {
      throw new BadRequestException(`Không thể xóa khoa vì còn ${majorsCount} ngành.`);
    }
    await this.facultyModel.deleteOne({ code: normalizedCode }).exec();
    return { success: true };
  }

  // ---------------- Majors (Ngành) ----------------
  async getMajors(user: AuthUser, facultyCode?: string): Promise<MajorEntity[]> {
    const filter: Record<string, unknown> = {};

    if (facultyCode) {
      filter.facultyCode = facultyCode.toUpperCase();
    }

    if (this.isAllScope(user)) {
      return this.majorModel.find(filter).sort({ facultyCode: 1, code: 1 }).exec();
    }

    if (this.isFacultyScope(user)) {
      filter.facultyCode = facultyCode
        ? { $in: user.facultyCodes.filter((f) => f === facultyCode.toUpperCase()) }
        : { $in: user.facultyCodes };
      return this.majorModel.find(filter).sort({ facultyCode: 1, code: 1 }).exec();
    }

    filter.code = { $in: user.majorCodes };
    return this.majorModel.find(filter).sort({ facultyCode: 1, code: 1 }).exec();
  }

  async createMajor(user: AuthUser, dto: CreateMajorDto): Promise<MajorEntity> {
    const targetFaculty = dto.facultyCode.trim().toUpperCase();
    if (!this.isAllScope(user)) {
      if (!this.isFacultyScope(user) || !user.facultyCodes.includes(targetFaculty)) {
        throw new ForbiddenException('Bạn không có quyền tạo ngành cho khoa này.');
      }
    }
    const code = dto.code.trim().toUpperCase();
    const existing = await this.majorModel.findOne({ code }).exec();
    if (existing) {
      throw new ConflictException(`Mã ngành ${code} đã tồn tại.`);
    }
    return this.majorModel.create({
      code,
      facultyCode: targetFaculty,
      isActive: true,
      name: dto.name.trim(),
    });
  }

  async updateMajor(user: AuthUser, code: string, dto: UpdateMajorDto): Promise<MajorEntity> {
    await this.assertMajorInScope(user, code);
    const major = await this.majorModel
      .findOneAndUpdate(
        { code: code.toUpperCase() },
        { $set: { name: dto.name.trim() } },
        { new: true },
      )
      .exec();
    if (!major) {
      throw new NotFoundException(`Không tìm thấy ngành ${code}.`);
    }
    return major;
  }

  async deleteMajor(user: AuthUser, code: string): Promise<{ success: boolean }> {
    const major = await this.assertMajorInScope(user, code);
    const studentCount = await this.studentModel
      .countDocuments({
        $or: [{ majorId: major._id.toString() }, { majorId: major.code }],
      })
      .exec();
    if (studentCount > 0) {
      throw new BadRequestException(`Không thể xóa ngành vì đang có ${studentCount} sinh viên.`);
    }
    await this.majorModel.deleteOne({ code: major.code }).exec();
    return { success: true };
  }

  // ---------------- Lecturers (Giảng viên) ----------------
  async getLecturers(user: AuthUser, query: ListLecturersQueryDto) {
    const filter: Record<string, unknown> = {
      role: { $ne: 'STUDENT' },
    };

    if (this.isAllScope(user)) {
      if (query.facultyCode) {
        filter.facultyCodes = query.facultyCode.toUpperCase();
      } else {
        filter.facultyCodes = { $exists: true, $not: { $size: 0 } };
      }
      if (query.majorCode) {
        filter.majorCodes = query.majorCode.toUpperCase();
      }
    } else if (this.isFacultyScope(user)) {
      filter.facultyCodes = query.facultyCode
        ? { $in: user.facultyCodes.filter((f) => f === query.facultyCode?.toUpperCase()) }
        : { $in: user.facultyCodes };
      if (query.majorCode) {
        filter.majorCodes = query.majorCode.toUpperCase();
      }
    } else {
      filter.majorCodes = query.majorCode
        ? { $in: user.majorCodes.filter((m) => m === query.majorCode?.toUpperCase()) }
        : { $in: user.majorCodes };
    }

    if (query.search?.trim()) {
      const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { institutionalCode: regex }, { institutionalEmail: regex }];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [total, lecturers] = await Promise.all([
      this.authUserModel.countDocuments(filter).exec(),
      this.authUserModel
        .find(filter)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .select(
          'institutionalCode name institutionalEmail facultyCodes majorCodes role status directPermissions permissionGrants permissionRevocations',
        )
        .exec(),
    ]);

    return {
      items: lecturers.map((lecturer) => ({
        email: lecturer.institutionalEmail,
        directPermissions: lecturer.directPermissions ?? [],
        permissionGrants: lecturer.permissionGrants ?? [],
        permissionRevocations: lecturer.permissionRevocations ?? [],
        facultyCodes: lecturer.facultyCodes,
        id: lecturer._id.toString(),
        institutionalCode: lecturer.institutionalCode,
        majorCodes: lecturer.majorCodes,
        name: lecturer.name,
        role: lecturer.role,
        status: lecturer.status,
      })),
      pagination: {
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
        limit,
        page,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ---------------- Students (Sinh viên) ----------------
  async getStudents(user: AuthUser, query: ListStudentsQueryDto) {
    let allowedMajorCodes: string[] | undefined;

    if (this.isAllScope(user)) {
      if (query.majorCode) {
        allowedMajorCodes = [query.majorCode.toUpperCase()];
      } else if (query.facultyCode) {
        const majors = await this.majorModel
          .find({ facultyCode: query.facultyCode.toUpperCase() })
          .exec();
        allowedMajorCodes = majors.map((m) => m.code);
      }
    } else if (this.isFacultyScope(user)) {
      const allowedFaculties = query.facultyCode
        ? user.facultyCodes.filter((f) => f === query.facultyCode?.toUpperCase())
        : user.facultyCodes;
      const majors = await this.majorModel.find({ facultyCode: { $in: allowedFaculties } }).exec();
      const codes = majors.map((m) => m.code);
      allowedMajorCodes = query.majorCode
        ? codes.filter((c) => c === query.majorCode?.toUpperCase())
        : codes;
    } else {
      allowedMajorCodes = query.majorCode
        ? user.majorCodes.filter((c) => c === query.majorCode?.toUpperCase())
        : user.majorCodes;
    }

    const majorsInScope = allowedMajorCodes
      ? await this.majorModel.find({ code: { $in: allowedMajorCodes } }).exec()
      : await this.majorModel.find().exec();

    const majorIdsAndCodes = new Set<string>();
    majorsInScope.forEach((m) => {
      majorIdsAndCodes.add(m.code);
      majorIdsAndCodes.add(m._id.toString());
    });

    const conditions: Array<Record<string, unknown>> = [
      { majorId: { $in: Array.from(majorIdsAndCodes) } },
    ];

    if (query.cohort?.trim()) {
      const trimmedCohort = query.cohort.trim();
      const numPart = trimmedCohort.replace(/^K/i, '');
      const cohortRegex = new RegExp(`^${trimmedCohort}$`, 'i');
      const numRegex = new RegExp(`^${numPart}$`, 'i');
      const classRegex = new RegExp(`(?:DH)?[A-Z]+${numPart}`, 'i');

      const yr = parseInt(numPart, 10);
      // Quy ước IUH: Khóa K{yr} nhập học năm (yr + 2004), tiền tố MSSV là (yr + 4).
      // Ví dụ: K18 nhập học 2022 -> MSSV bắt đầu bằng 22. K22 nhập học 2026 -> MSSV bắt đầu bằng 26.
      // MSSV không bao giờ bắt đầu bằng số thứ tự khóa (numPart).
      const yrCodeRegex =
        Number.isInteger(yr) && yr >= 14 && yr <= 35 ? new RegExp(`^${yr + 4}`) : undefined;
      const legacyBuggyCohortRegex =
        Number.isInteger(yr) && yr >= 14 && yr <= 35
          ? new RegExp(`^(?:K)?${yr + 4}$`, 'i')
          : undefined;

      const cohortOrConditions: Array<Record<string, unknown>> = [
        { cohort: cohortRegex },
        { cohort: numRegex },
        { className: classRegex },
      ];
      if (yrCodeRegex) {
        cohortOrConditions.push({ studentCode: yrCodeRegex });
      }
      if (legacyBuggyCohortRegex) {
        cohortOrConditions.push({ cohort: legacyBuggyCohortRegex });
      }

      conditions.push({ $or: cohortOrConditions });
    }

    if (query.search?.trim()) {
      const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      conditions.push({
        $or: [{ studentCode: regex }, { fullName: regex }, { className: regex }],
      });
    }

    const filter: Record<string, unknown> =
      conditions.length === 1 ? conditions[0] : { $and: conditions };

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [total, students] = await Promise.all([
      this.studentModel.countDocuments(filter).exec(),
      this.studentModel.find(filter).sort({ studentCode: 1 }).skip(skip).limit(limit).exec(),
    ]);

    const majorMap = new Map<string, MajorEntity>();
    majorsInScope.forEach((m) => {
      majorMap.set(m.code, m);
      majorMap.set(m._id.toString(), m);
    });

    const items = students.map((s, index) => {
      const major = majorMap.get(s.majorId);
      const dobStr = s.dateOfBirth ? s.dateOfBirth.toISOString().split('T')[0] : undefined;

      return {
        className: s.className ?? '',
        cohort: resolveStudentCohort(s.cohort, s.className, s.studentCode),
        dateOfBirth: dobStr ?? '',
        fullName: s.fullName,
        gender: s.gender ?? '',
        id: s._id.toString(),
        majorCode: major?.code ?? s.majorId,
        majorName: major?.name ?? '',
        phone: s.phone ?? '',
        placeOfBirth: s.placeOfBirth ?? '',
        stt: skip + index + 1,
        studentCode: s.studentCode,
      };
    });

    return {
      items,
      pagination: {
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
        limit,
        page,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createStudent(user: AuthUser, majorCode: string, dto: CreateStudentDto) {
    const major = await this.assertMajorInScope(user, majorCode);
    const studentCode = dto.studentCode.trim().toUpperCase();

    const existingStudent = await this.studentModel.findOne({ studentCode }).exec();
    if (existingStudent) {
      throw new ConflictException(`Sinh viên có MSSV ${studentCode} đã tồn tại.`);
    }

    let account = await this.authUserModel
      .findOne({ institutionalCode: studentCode.toLowerCase() })
      .exec();
    if (!account) {
      let email: string;
      try {
        email = generateStudentEmail(studentCode, dto.fullName);
      } catch {
        email = `${studentCode.toLowerCase()}@student.iuh.edu.vn`;
      }

      const defaultPasswordHash = await hash(studentCode, DEFAULT_HASH_ROUNDS);
      account = await this.authUserModel.create({
        facultyCodes: [major.facultyCode],
        institutionalCode: studentCode.toLowerCase(),
        institutionalEmail: email,
        majorCodes: [major.code],
        name: dto.fullName.trim(),
        passwordHash: defaultPasswordHash,
        role: 'STUDENT',
        status: 'ACTIVE',
      });
    }

    const cohort =
      resolveStudentCohort(dto.cohort, dto.className, studentCode) || `K${studentCode.slice(0, 2)}`;
    let dateOfBirth: Date | undefined;
    if (dto.dateOfBirth) {
      const parsed = new Date(dto.dateOfBirth);
      if (!Number.isNaN(parsed.getTime())) {
        dateOfBirth = parsed;
      }
    }

    return this.studentModel.create({
      accountId: account._id.toString(),
      className: dto.className?.trim(),
      cohort,
      dateOfBirth,
      fullName: dto.fullName.trim(),
      gender: dto.gender?.trim(),
      majorId: major._id.toString(),
      phone: dto.phone?.trim(),
      placeOfBirth: dto.placeOfBirth?.trim(),
      publishedFields: [],
      studentCode,
    });
  }

  async updateStudent(
    user: AuthUser,
    majorCode: string,
    studentCode: string,
    dto: UpdateStudentDto,
  ) {
    const major = await this.assertMajorInScope(user, majorCode);
    const normalizedCode = studentCode.trim().toUpperCase();

    const student = await this.studentModel
      .findOne({
        majorId: { $in: [major._id.toString(), major.code] },
        studentCode: normalizedCode,
      })
      .exec();

    if (!student) {
      throw new NotFoundException(
        `Không tìm thấy sinh viên ${studentCode} trong ngành ${majorCode}.`,
      );
    }

    if (dto.fullName) {
      student.fullName = dto.fullName.trim();
      await this.authUserModel
        .updateOne({ _id: student.accountId }, { $set: { name: student.fullName } })
        .exec();
    }
    if (dto.className !== undefined) {
      student.className = dto.className.trim();
    }
    if (dto.dateOfBirth !== undefined) {
      const parsed = new Date(dto.dateOfBirth);
      student.dateOfBirth = Number.isNaN(parsed.getTime()) ? undefined : parsed;
    }
    if (dto.gender !== undefined) {
      student.gender = dto.gender.trim();
    }
    if (dto.placeOfBirth !== undefined) {
      student.placeOfBirth = dto.placeOfBirth.trim();
    }
    if (dto.phone !== undefined) {
      student.phone = dto.phone.trim();
    }
    if (dto.cohort !== undefined) {
      student.cohort = dto.cohort.trim();
    }

    return student.save();
  }

  async deleteStudent(user: AuthUser, majorCode: string, studentCode: string) {
    const major = await this.assertMajorInScope(user, majorCode);
    const normalizedCode = studentCode.trim().toUpperCase();

    const student = await this.studentModel
      .findOne({
        majorId: { $in: [major._id.toString(), major.code] },
        studentCode: normalizedCode,
      })
      .exec();

    if (!student) {
      throw new NotFoundException(
        `Không tìm thấy sinh viên ${studentCode} trong ngành ${majorCode}.`,
      );
    }

    await Promise.all([
      this.studentModel.deleteOne({ _id: student._id }).exec(),
      this.authUserModel.deleteOne({ _id: student.accountId }).exec(),
    ]);

    return { success: true };
  }

  // ---------------- Excel Import / Export ----------------
  async importStudents(user: AuthUser, majorCode: string, rows: ImportStudentRowDto[]) {
    const major = await this.assertMajorInScope(user, majorCode);
    let importedCount = 0;
    const errors: string[] = [];

    for (const row of rows) {
      try {
        const studentCode = row.studentCode.trim().toUpperCase();
        let dateOfBirth: Date | undefined;
        if (row.dateOfBirth) {
          const parsed = new Date(row.dateOfBirth);
          if (!Number.isNaN(parsed.getTime())) {
            dateOfBirth = parsed;
          }
        }

        const existing = await this.studentModel.findOne({ studentCode }).exec();
        if (existing) {
          existing.fullName = row.fullName.trim();
          existing.className = row.className?.trim() ?? existing.className;
          existing.dateOfBirth = dateOfBirth ?? existing.dateOfBirth;
          existing.gender = row.gender?.trim() ?? existing.gender;
          existing.placeOfBirth = row.placeOfBirth?.trim() ?? existing.placeOfBirth;
          existing.phone = row.phone?.trim() ?? existing.phone;
          existing.majorId = major._id.toString();
          await existing.save();
          await this.authUserModel
            .updateOne(
              { _id: existing.accountId },
              { $set: { majorCodes: [major.code], name: existing.fullName } },
            )
            .exec();
        } else {
          let email: string;
          try {
            email = generateStudentEmail(studentCode, row.fullName);
          } catch {
            email = `${studentCode.toLowerCase()}@student.iuh.edu.vn`;
          }
          const defaultPasswordHash = await hash(studentCode, DEFAULT_HASH_ROUNDS);
          const account = await this.authUserModel.create({
            facultyCodes: [major.facultyCode],
            institutionalCode: studentCode.toLowerCase(),
            institutionalEmail: email,
            majorCodes: [major.code],
            name: row.fullName.trim(),
            passwordHash: defaultPasswordHash,
            role: 'STUDENT',
            status: 'ACTIVE',
          });

          await this.studentModel.create({
            accountId: account._id.toString(),
            className: row.className?.trim(),
            cohort:
              resolveStudentCohort(row.cohort, row.className, studentCode) ||
              `K${studentCode.slice(0, 2)}`,
            dateOfBirth,
            fullName: row.fullName.trim(),
            gender: row.gender?.trim(),
            majorId: major._id.toString(),
            phone: row.phone?.trim(),
            placeOfBirth: row.placeOfBirth?.trim(),
            publishedFields: [],
            studentCode,
          });
        }
        importedCount++;
      } catch (err: unknown) {
        errors.push(`MSSV ${row.studentCode}: ${(err as Error).message}`);
      }
    }

    return { errors, importedCount, totalRows: rows.length };
  }

  async exportStudents(user: AuthUser, majorCode: string) {
    const major = await this.assertMajorInScope(user, majorCode);
    const students = await this.studentModel
      .find({ majorId: { $in: [major._id.toString(), major.code] } })
      .sort({ studentCode: 1 })
      .exec();

    const exportRows = students.map((s) => ({
      className: s.className,
      cohort: resolveStudentCohort(s.cohort, s.className, s.studentCode),
      dateOfBirth: s.dateOfBirth ? s.dateOfBirth.toISOString().split('T')[0] : '',
      fullName: s.fullName,
      gender: s.gender,
      phone: s.phone,
      placeOfBirth: s.placeOfBirth,
      studentCode: s.studentCode,
    }));

    return this.excelService.generateStudentExport(exportRows, major.name);
  }
}
