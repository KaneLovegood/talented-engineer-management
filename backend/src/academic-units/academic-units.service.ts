import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { hash } from 'bcrypt';
import { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { ROLE_BASE_PERMISSIONS } from '../auth/rbac.types';
import {
  type AuthUserDocument,
  AuthUserEntity,
  type EmbeddedStudentProfile,
} from '../auth/schemas/auth-user.schema';
import { generateStudentEmail } from '../auth/student-email.util';
import {
  REFERENCE_CACHE_KEYS,
  ReferenceCacheService,
} from '../common/cache/reference-cache.service';
import {
  type EmbeddedMajor,
  FacultyDocument,
  FacultyEntity,
  flattenFacultyMajors,
  type MajorRecord,
} from '../programs/schemas/faculty.schema';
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

function sortMajors(majors: MajorRecord[]): MajorRecord[] {
  return majors.sort(
    (a, b) => a.facultyCode.localeCompare(b.facultyCode) || a.code.localeCompare(b.code),
  );
}

@Injectable()
export class AcademicUnitsService {
  constructor(
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly excelService: AcademicUnitsExcelService,
    @Optional()
    private readonly referenceCache?: ReferenceCacheService,
  ) {}

  // ---------------- Scope & Cache Helpers ----------------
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

  private async loadAllFaculties(): Promise<FacultyEntity[]> {
    const loader = () => this.facultyModel.find().sort({ code: 1 }).lean().exec();
    if (this.referenceCache) {
      return this.referenceCache.getOrSet(REFERENCE_CACHE_KEYS.FACULTIES_ALL, loader);
    }
    return loader();
  }

  private async loadAllMajors(): Promise<MajorRecord[]> {
    const loader = async () => sortMajors(flattenFacultyMajors(await this.loadAllFaculties()));
    if (this.referenceCache) {
      return this.referenceCache.getOrSet(REFERENCE_CACHE_KEYS.MAJORS_ALL, loader);
    }
    return loader();
  }

  private async invalidateCaches(): Promise<void> {
    await this.referenceCache?.invalidate(
      REFERENCE_CACHE_KEYS.FACULTIES_ALL,
      REFERENCE_CACHE_KEYS.MAJORS_ALL,
    );
  }

  private async assertMajorInScope(user: AuthUser, majorCode: string): Promise<MajorRecord> {
    const normalized = majorCode.toUpperCase();
    const faculty = await this.facultyModel.findOne({ 'majors.code': normalized }).lean().exec();
    const major = faculty
      ? flattenFacultyMajors([faculty]).find((m) => m.code.toUpperCase() === normalized)
      : undefined;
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

  /**
   * Enforces student-management RBAC:
   * - SYSTEM_ADMINISTRATOR: full control across all majors.
   * - Other staff roles: requires matching `STUDENT_CREATE` / `STUDENT_UPDATE` / `STUDENT_DELETE`
   *   permission (falling back to ROLE_BASE_PERMISSIONS when invoked without resolved permissions)
   *   within their hierarchical major/faculty/all scope.
   */
  private async assertCanManageMajorStudents(
    user: AuthUser,
    majorCode: string,
    requiredPermission: 'STUDENT_CREATE' | 'STUDENT_UPDATE' | 'STUDENT_DELETE',
  ): Promise<MajorRecord> {
    const major = await this.assertMajorInScope(user, majorCode);
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return major;
    }

    const hasPermission = Array.isArray(user.permissions)
      ? user.permissions.includes(requiredPermission)
      : user.roleCodes.some((role) =>
          (ROLE_BASE_PERMISSIONS[role] ?? []).includes(requiredPermission),
        );
    if (!hasPermission) {
      throw new ForbiddenException(
        'Vai trò của bạn không có quyền chỉnh sửa danh sách sinh viên theo ngành.',
      );
    }

    return major;
  }

  private toStudentResponse(accountId: string, profile: EmbeddedStudentProfile) {
    return {
      _id: accountId,
      accountId,
      className: profile.className,
      cohort: profile.cohort,
      dateOfBirth: profile.dateOfBirth,
      fullName: profile.fullName,
      gender: profile.gender,
      majorId: profile.majorId,
      phone: profile.phone,
      placeOfBirth: profile.placeOfBirth,
      publishedFields: profile.publishedFields ?? [],
      specialization: profile.specialization,
      studentCode: profile.studentCode,
    };
  }

  private parseOptionalDate(raw?: string): Date | undefined {
    if (!raw) {
      return undefined;
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }

  // ---------------- Faculties (Khoa) ----------------
  async getFaculties(user: AuthUser): Promise<FacultyEntity[]> {
    if (this.isAllScope(user)) {
      return this.loadAllFaculties();
    }
    if (this.isFacultyScope(user)) {
      return this.facultyModel
        .find({ code: { $in: user.facultyCodes } })
        .sort({ code: 1 })
        .lean()
        .exec();
    }
    return this.facultyModel
      .find({ 'majors.code': { $in: user.majorCodes } })
      .sort({ code: 1 })
      .lean()
      .exec();
  }

  async createFaculty(user: AuthUser, dto: CreateFacultyDto): Promise<FacultyEntity> {
    const canCreateFaculty =
      this.isAllScope(user) || Boolean(user.permissions?.includes('FACULTY_CREATE'));
    if (!canCreateFaculty) {
      throw new ForbiddenException('Bạn không có quyền tạo Khoa.');
    }
    const code = dto.code.trim().toUpperCase();
    const existing = await this.facultyModel.findOne({ code }).exec();
    if (existing) {
      throw new ConflictException(`Mã khoa ${code} đã tồn tại.`);
    }
    const created = await this.facultyModel.create({
      code,
      isActive: true,
      majors: [],
      name: dto.name.trim(),
    });
    if (!this.isAllScope(user) && user.id && typeof this.authUserModel?.updateOne === 'function') {
      await this.authUserModel
        .updateOne({ _id: user.id }, { $addToSet: { facultyCodes: code } })
        .exec();
    }
    await this.invalidateCaches();
    return created;
  }

  async updateFaculty(user: AuthUser, code: string, dto: UpdateFacultyDto): Promise<FacultyEntity> {
    const normalizedCode = code.toUpperCase();
    const canUpdateOwnFaculty =
      Boolean(user.facultyCodes?.map((f) => f.toUpperCase()).includes(normalizedCode)) &&
      (this.isFacultyScope(user) || Boolean(user.permissions?.includes('FACULTY_UPDATE')));
    if (!this.isAllScope(user) && !canUpdateOwnFaculty) {
      throw new ForbiddenException('Bạn không có quyền sửa thông tin Khoa này.');
    }
    const faculty = await this.facultyModel
      .findOneAndUpdate(
        { code: normalizedCode },
        { $set: { name: dto.name.trim() } },
        { returnDocument: 'after' },
      )
      .exec();
    if (!faculty) {
      throw new NotFoundException(`Không tìm thấy khoa ${code}.`);
    }
    await this.invalidateCaches();
    return faculty;
  }

  async deleteFaculty(user: AuthUser, code: string): Promise<{ success: boolean }> {
    const normalizedCode = code.toUpperCase();
    const canDeleteOwnFaculty =
      Boolean(user.facultyCodes?.map((f) => f.toUpperCase()).includes(normalizedCode)) &&
      (this.isFacultyScope(user) || Boolean(user.permissions?.includes('FACULTY_DELETE')));
    if (!this.isAllScope(user) && !canDeleteOwnFaculty) {
      throw new ForbiddenException('Bạn không có quyền xóa Khoa này.');
    }
    const faculty = await this.facultyModel.findOne({ code: normalizedCode }).lean().exec();
    const majorsCount = faculty?.majors?.length ?? 0;
    if (majorsCount > 0) {
      throw new BadRequestException(`Không thể xóa khoa vì còn ${majorsCount} ngành.`);
    }
    await this.facultyModel.deleteOne({ code: normalizedCode }).exec();
    if (typeof this.authUserModel?.updateMany === 'function') {
      await this.authUserModel
        .updateMany({ facultyCodes: normalizedCode }, { $pull: { facultyCodes: normalizedCode } })
        .exec();
    }
    await this.invalidateCaches();
    return { success: true };
  }

  // ---------------- Majors (Ngành) ----------------
  async getMajors(user: AuthUser, facultyCode?: string): Promise<MajorRecord[]> {
    const upperFaculty = facultyCode?.toUpperCase();

    if (this.isAllScope(user)) {
      if (!upperFaculty) {
        return this.loadAllMajors();
      }
      const faculties = await this.facultyModel.find({ code: upperFaculty }).lean().exec();
      return sortMajors(flattenFacultyMajors(faculties));
    }

    if (this.isFacultyScope(user)) {
      const allowedFaculties = upperFaculty
        ? user.facultyCodes.filter((f) => f === upperFaculty)
        : user.facultyCodes;
      const faculties = await this.facultyModel
        .find({ code: { $in: allowedFaculties } })
        .lean()
        .exec();
      return sortMajors(flattenFacultyMajors(faculties));
    }

    const filter: Record<string, unknown> = { 'majors.code': { $in: user.majorCodes } };
    if (upperFaculty) {
      filter.code = upperFaculty;
    }
    const faculties = await this.facultyModel.find(filter).lean().exec();
    const majorSet = new Set(user.majorCodes);
    return sortMajors(flattenFacultyMajors(faculties).filter((m) => majorSet.has(m.code)));
  }

  async createMajor(user: AuthUser, dto: CreateMajorDto): Promise<MajorRecord> {
    const targetFaculty = dto.facultyCode.trim().toUpperCase();
    if (!this.isAllScope(user)) {
      const inOwnFaculty = user.facultyCodes
        .map((code) => code.toUpperCase())
        .includes(targetFaculty);
      const canCreateInFaculty =
        inOwnFaculty &&
        (this.isFacultyScope(user) || Boolean(user.permissions?.includes('MAJOR_CREATE')));
      if (!canCreateInFaculty) {
        throw new ForbiddenException('Bạn không có quyền tạo ngành cho khoa này.');
      }
    }
    const code = dto.code.trim().toUpperCase();
    const existing = await this.facultyModel
      .findOne({ 'majors.code': code })
      .select({ _id: 1 })
      .lean()
      .exec();
    if (existing) {
      throw new ConflictException(`Mã ngành ${code} đã tồn tại.`);
    }

    const newMajor: EmbeddedMajor = {
      _id: uuidv7(),
      code,
      isActive: true,
      name: dto.name.trim(),
    };
    const updateResult = await this.facultyModel
      .updateOne({ code: targetFaculty }, { $push: { majors: newMajor } })
      .exec();
    if (updateResult.matchedCount === 0) {
      throw new NotFoundException(`Không tìm thấy khoa ${targetFaculty}.`);
    }
    if (
      !this.isAllScope(user) &&
      !this.isFacultyScope(user) &&
      user.id &&
      typeof this.authUserModel?.updateOne === 'function'
    ) {
      await this.authUserModel
        .updateOne({ _id: user.id }, { $addToSet: { majorCodes: code } })
        .exec();
    }

    await this.invalidateCaches();
    return {
      _id: newMajor._id,
      code: newMajor.code,
      facultyCode: targetFaculty,
      isActive: newMajor.isActive,
      name: newMajor.name,
    };
  }

  async updateMajor(user: AuthUser, code: string, dto: UpdateMajorDto): Promise<MajorRecord> {
    await this.assertMajorInScope(user, code);
    const normalizedCode = code.toUpperCase();
    const updatedFaculty = await this.facultyModel
      .findOneAndUpdate(
        { 'majors.code': normalizedCode },
        { $set: { 'majors.$.name': dto.name.trim() } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    const major = updatedFaculty
      ? flattenFacultyMajors([updatedFaculty]).find((m) => m.code.toUpperCase() === normalizedCode)
      : undefined;
    if (!major) {
      throw new NotFoundException(`Không tìm thấy ngành ${code}.`);
    }
    await this.invalidateCaches();
    return major;
  }

  async deleteMajor(user: AuthUser, code: string): Promise<{ success: boolean }> {
    const major = await this.assertMajorInScope(user, code);
    const studentCount = await this.authUserModel
      .countDocuments({
        role: 'STUDENT',
        $or: [{ 'studentProfile.majorId': major._id }, { 'studentProfile.majorId': major.code }],
      })
      .exec();
    if (studentCount > 0) {
      throw new BadRequestException(`Không thể xóa ngành vì đang có ${studentCount} sinh viên.`);
    }
    await this.facultyModel
      .updateOne({ code: major.facultyCode }, { $pull: { majors: { code: major.code } } })
      .exec();
    if (typeof this.authUserModel?.updateMany === 'function') {
      await this.authUserModel
        .updateMany({ majorCodes: major.code }, { $pull: { majorCodes: major.code } })
        .exec();
    }
    await this.invalidateCaches();
    return { success: true };
  }

  // ---------------- Lecturers (Giảng viên) ----------------
  async getLecturers(user: AuthUser, query: ListLecturersQueryDto) {
    const role = query.role?.trim().toUpperCase();
    const filter: Record<string, unknown> = {
      role: role ? { $eq: role, $ne: 'STUDENT' } : { $ne: 'STUDENT' },
    };

    if (this.isAllScope(user)) {
      filter.facultyCodes = query.facultyCode
        ? query.facultyCode.toUpperCase()
        : { $exists: true, $not: { $size: 0 } };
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
          'institutionalCode name institutionalEmail facultyCodes majorCodes role status permissionGrants permissionRevocations',
        )
        .exec(),
    ]);

    return {
      items: lecturers.map((lecturer) => ({
        email: lecturer.institutionalEmail,
        facultyCodes: lecturer.facultyCodes,
        id: lecturer._id.toString(),
        institutionalCode: lecturer.institutionalCode,
        majorCodes: lecturer.majorCodes,
        name: lecturer.name,
        permissionGrants: lecturer.permissionGrants ?? [],
        permissionRevocations: lecturer.permissionRevocations ?? [],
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
    const allFaculties = await this.loadAllFaculties();
    const allMajors = sortMajors(flattenFacultyMajors(allFaculties));
    const facultyNameMap = new Map(allFaculties.map((f) => [f.code, f.name]));
    const upperMajor = query.majorCode?.toUpperCase();
    const upperFaculty = query.facultyCode?.toUpperCase();

    let majorsInScope: MajorRecord[];
    if (this.isAllScope(user)) {
      majorsInScope = allMajors.filter(
        (m) =>
          (!upperMajor || m.code === upperMajor) &&
          (!upperFaculty || m.facultyCode === upperFaculty),
      );
    } else if (this.isFacultyScope(user)) {
      const allowedFaculties = new Set(
        upperFaculty ? user.facultyCodes.filter((f) => f === upperFaculty) : user.facultyCodes,
      );
      majorsInScope = allMajors.filter(
        (m) => allowedFaculties.has(m.facultyCode) && (!upperMajor || m.code === upperMajor),
      );
    } else {
      const allowedMajors = new Set(
        upperMajor ? user.majorCodes.filter((c) => c === upperMajor) : user.majorCodes,
      );
      majorsInScope = allMajors.filter((m) => allowedMajors.has(m.code));
    }

    const majorIdsAndCodes = new Set<string>();
    const majorMap = new Map<string, MajorRecord>();
    majorsInScope.forEach((m) => {
      majorIdsAndCodes.add(m.code);
      majorIdsAndCodes.add(m._id);
      majorMap.set(m.code, m);
      majorMap.set(m._id, m);
    });

    const conditions: Array<Record<string, unknown>> = [
      { role: 'STUDENT', studentProfile: { $ne: null } },
      { 'studentProfile.majorId': { $in: Array.from(majorIdsAndCodes) } },
    ];

    if (query.cohort?.trim()) {
      const trimmedCohort = query.cohort.trim();
      const numPart = trimmedCohort.replace(/^K/i, '');
      const yr = parseInt(numPart, 10);
      const cohortOrConditions: Array<Record<string, unknown>> = [
        { 'studentProfile.cohort': new RegExp(`^${trimmedCohort}$`, 'i') },
        { 'studentProfile.cohort': new RegExp(`^${numPart}$`, 'i') },
        { 'studentProfile.className': new RegExp(`(?:DH)?[A-Z]+${numPart}`, 'i') },
      ];
      // Quy ước IUH: Khóa K{yr} nhập học năm (yr + 2004), tiền tố MSSV là (yr + 4).
      if (Number.isInteger(yr) && yr >= 14 && yr <= 35) {
        cohortOrConditions.push({ 'studentProfile.studentCode': new RegExp(`^${yr + 4}`) });
        cohortOrConditions.push({ 'studentProfile.cohort': new RegExp(`^(?:K)?${yr + 4}$`, 'i') });
      }
      conditions.push({ $or: cohortOrConditions });
    }

    if (query.search?.trim()) {
      const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      conditions.push({
        $or: [
          { 'studentProfile.studentCode': regex },
          { 'studentProfile.fullName': regex },
          { 'studentProfile.className': regex },
          { institutionalEmail: regex },
        ],
      });
    }

    const filter: Record<string, unknown> = { $and: conditions };
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [total, studentUsers] = await Promise.all([
      this.authUserModel.countDocuments(filter).exec(),
      this.authUserModel
        .find(filter)
        .sort({ 'studentProfile.studentCode': 1 })
        .skip(skip)
        .limit(limit)
        .exec(),
    ]);

    const items = studentUsers.map((u, index) => {
      const s = u.studentProfile!;
      const major = majorMap.get(s.majorId);
      const facultyCode = major?.facultyCode ?? u.facultyCodes?.[0] ?? '';
      const dob = s.dateOfBirth ?? u.dateOfBirth;
      const dobStr = dob ? new Date(dob).toISOString().split('T')[0] : undefined;
      const avatarUrl =
        u.avatarUrl ?? (u.avatarStorageKey ? `/api/auth/avatar/${u._id.toString()}` : null);

      return {
        avatarUrl,
        className: s.className ?? '',
        cohort: resolveStudentCohort(s.cohort, s.className, s.studentCode),
        dateOfBirth: dobStr ?? '',
        email: u.institutionalEmail ?? '',
        facultyCode,
        facultyName: facultyNameMap.get(facultyCode) ?? '',
        fullName: s.fullName,
        gender: s.gender ?? '',
        id: u._id.toString(),
        majorCode: major?.code ?? s.majorId,
        majorName: major?.name ?? '',
        phone: s.phone ?? u.phone ?? '',
        placeOfBirth: s.placeOfBirth ?? '',
        status: u.status ?? 'ACTIVE',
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
    const major = await this.assertCanManageMajorStudents(user, majorCode, 'STUDENT_CREATE');
    const studentCode = dto.studentCode.trim().toUpperCase();

    const existing = await this.authUserModel
      .findOne({
        $or: [
          { 'studentProfile.studentCode': studentCode },
          { institutionalCode: studentCode.toLowerCase() },
        ],
      })
      .exec();
    if (existing?.studentProfile) {
      throw new ConflictException(`Sinh viên có MSSV ${studentCode} đã tồn tại.`);
    }

    const cohort =
      resolveStudentCohort(dto.cohort, dto.className, studentCode) || `K${studentCode.slice(0, 2)}`;
    const dateOfBirth = this.parseOptionalDate(dto.dateOfBirth);
    const fullName = dto.fullName.trim();
    const phone = dto.phone?.trim();

    const studentProfile: EmbeddedStudentProfile = {
      className: dto.className?.trim(),
      cohort,
      dateOfBirth,
      fullName,
      gender: dto.gender?.trim(),
      majorId: major._id,
      phone,
      placeOfBirth: dto.placeOfBirth?.trim(),
      publishedFields: [],
      studentCode,
    };

    if (existing) {
      if (existing.role !== 'STUDENT') {
        throw new ConflictException(`Mã ${studentCode} đã được sử dụng bởi tài khoản khác.`);
      }
      existing.facultyCodes = [major.facultyCode];
      existing.majorCodes = [major.code];
      existing.name = fullName;
      existing.phone = phone ?? existing.phone;
      existing.dateOfBirth = dateOfBirth ?? existing.dateOfBirth;
      existing.studentProfile = studentProfile;
      await existing.save();
      return this.toStudentResponse(existing._id.toString(), studentProfile);
    }

    let email: string;
    try {
      email = generateStudentEmail(studentCode, fullName);
    } catch {
      email = `${studentCode.toLowerCase()}@student.iuh.edu.vn`;
    }
    const defaultPasswordHash = await hash(studentCode, DEFAULT_HASH_ROUNDS);
    const account = await this.authUserModel.create({
      dateOfBirth,
      facultyCodes: [major.facultyCode],
      institutionalCode: studentCode.toLowerCase(),
      institutionalEmail: email,
      majorCodes: [major.code],
      name: fullName,
      passwordHash: defaultPasswordHash,
      phone,
      role: 'STUDENT',
      status: 'ACTIVE',
      studentProfile,
    });

    return this.toStudentResponse(account._id.toString(), studentProfile);
  }

  async updateStudent(
    user: AuthUser,
    majorCode: string,
    studentCode: string,
    dto: UpdateStudentDto,
  ) {
    const major = await this.assertCanManageMajorStudents(user, majorCode, 'STUDENT_UPDATE');
    const normalizedCode = studentCode.trim().toUpperCase();

    const account = await this.authUserModel
      .findOne({
        role: 'STUDENT',
        'studentProfile.majorId': { $in: [major._id, major.code] },
        'studentProfile.studentCode': normalizedCode,
      })
      .exec();

    if (!account?.studentProfile) {
      throw new NotFoundException(
        `Không tìm thấy sinh viên ${studentCode} trong ngành ${majorCode}.`,
      );
    }

    const profile = account.studentProfile;
    if (dto.fullName) {
      const trimmed = dto.fullName.trim();
      profile.fullName = trimmed;
      account.name = trimmed;
    }
    if (dto.className !== undefined) {
      profile.className = dto.className.trim();
    }
    if (dto.dateOfBirth !== undefined) {
      const nextDob = this.parseOptionalDate(dto.dateOfBirth);
      profile.dateOfBirth = nextDob;
      account.dateOfBirth = nextDob;
    }
    if (dto.gender !== undefined) {
      profile.gender = dto.gender.trim();
    }
    if (dto.placeOfBirth !== undefined) {
      profile.placeOfBirth = dto.placeOfBirth.trim();
    }
    if (dto.phone !== undefined) {
      const trimmedPhone = dto.phone.trim();
      profile.phone = trimmedPhone;
      account.phone = trimmedPhone;
    }
    if (dto.cohort !== undefined) {
      profile.cohort = dto.cohort.trim();
    }

    await account.save();
    return this.toStudentResponse(account._id.toString(), profile);
  }

  async deleteStudent(user: AuthUser, majorCode: string, studentCode: string) {
    const major = await this.assertCanManageMajorStudents(user, majorCode, 'STUDENT_DELETE');
    const normalizedCode = studentCode.trim().toUpperCase();

    const account = await this.authUserModel
      .findOne({
        role: 'STUDENT',
        'studentProfile.majorId': { $in: [major._id, major.code] },
        'studentProfile.studentCode': normalizedCode,
      })
      .exec();

    if (!account?.studentProfile) {
      throw new NotFoundException(
        `Không tìm thấy sinh viên ${studentCode} trong ngành ${majorCode}.`,
      );
    }

    await this.authUserModel.deleteOne({ _id: account._id }).exec();
    return { success: true };
  }

  // ---------------- Excel Import / Export ----------------
  async importStudents(user: AuthUser, majorCode: string, rows: ImportStudentRowDto[]) {
    const major = await this.assertCanManageMajorStudents(user, majorCode, 'STUDENT_CREATE');
    let importedCount = 0;
    const errors: string[] = [];

    for (const row of rows) {
      try {
        const studentCode = row.studentCode.trim().toUpperCase();
        const dateOfBirth = this.parseOptionalDate(row.dateOfBirth);
        const fullName = row.fullName.trim();

        const existing = await this.authUserModel
          .findOne({
            $or: [
              { 'studentProfile.studentCode': studentCode },
              { institutionalCode: studentCode.toLowerCase() },
            ],
          })
          .exec();

        if (existing) {
          if (existing.role !== 'STUDENT') {
            errors.push(
              `MSSV ${studentCode}: Mã đã được sử dụng bởi tài khoản không phải sinh viên.`,
            );
            continue;
          }
          const prev = existing.studentProfile;
          const prevMajorId = prev?.majorId;
          const belongsToSameMajor =
            !prevMajorId || prevMajorId === major._id || prevMajorId === major.code;
          if (!belongsToSameMajor && !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
            errors.push(
              `MSSV ${studentCode}: Sinh viên đã thuộc ngành khác, bạn không có quyền chuyển ngành.`,
            );
            continue;
          }
          const nextDob = dateOfBirth ?? prev?.dateOfBirth ?? existing.dateOfBirth;
          const nextPhone = row.phone?.trim() ?? prev?.phone ?? existing.phone;
          existing.name = fullName;
          existing.facultyCodes = [major.facultyCode];
          existing.majorCodes = [major.code];
          existing.dateOfBirth = nextDob;
          existing.phone = nextPhone;
          existing.studentProfile = {
            className: row.className?.trim() ?? prev?.className,
            cohort:
              prev?.cohort ??
              (resolveStudentCohort(row.cohort, row.className, studentCode) ||
                `K${studentCode.slice(0, 2)}`),
            dateOfBirth: nextDob,
            fullName,
            gender: row.gender?.trim() ?? prev?.gender,
            majorId: major._id,
            phone: nextPhone,
            placeOfBirth: row.placeOfBirth?.trim() ?? prev?.placeOfBirth,
            publishedFields: prev?.publishedFields ?? [],
            specialization: prev?.specialization,
            studentCode,
          };
          await existing.save();
        } else {
          let email: string;
          try {
            email = generateStudentEmail(studentCode, fullName);
          } catch {
            email = `${studentCode.toLowerCase()}@student.iuh.edu.vn`;
          }
          const defaultPasswordHash = await hash(studentCode, DEFAULT_HASH_ROUNDS);
          const phone = row.phone?.trim();
          await this.authUserModel.create({
            dateOfBirth,
            facultyCodes: [major.facultyCode],
            institutionalCode: studentCode.toLowerCase(),
            institutionalEmail: email,
            majorCodes: [major.code],
            name: fullName,
            passwordHash: defaultPasswordHash,
            phone,
            role: 'STUDENT',
            status: 'ACTIVE',
            studentProfile: {
              className: row.className?.trim(),
              cohort:
                resolveStudentCohort(row.cohort, row.className, studentCode) ||
                `K${studentCode.slice(0, 2)}`,
              dateOfBirth,
              fullName,
              gender: row.gender?.trim(),
              majorId: major._id,
              phone,
              placeOfBirth: row.placeOfBirth?.trim(),
              publishedFields: [],
              studentCode,
            },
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
    const studentUsers = await this.authUserModel
      .find({
        role: 'STUDENT',
        studentProfile: { $ne: null },
        'studentProfile.majorId': { $in: [major._id, major.code] },
      })
      .sort({ 'studentProfile.studentCode': 1 })
      .exec();

    const exportRows = studentUsers.map((u) => {
      const s = u.studentProfile!;
      const dob = s.dateOfBirth ?? u.dateOfBirth;
      return {
        className: s.className,
        cohort: resolveStudentCohort(s.cohort, s.className, s.studentCode),
        dateOfBirth: dob ? new Date(dob).toISOString().split('T')[0] : '',
        fullName: s.fullName,
        gender: s.gender,
        phone: s.phone ?? u.phone,
        placeOfBirth: s.placeOfBirth,
        studentCode: s.studentCode,
      };
    });

    return this.excelService.generateStudentExport(exportRows, major.name);
  }
}
