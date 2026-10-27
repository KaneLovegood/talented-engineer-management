import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { NotificationsService } from '../notifications/notifications.service';
import { ProgramClassesRepository } from './program-classes.repository';

interface ProgramRecord {
  _id: string;
  name?: string;
  facultyCode: string;
  majorCode: string;
}

export interface ProgramClassRecord {
  _id: string;
  capacity?: number;
  code?: string;
  name?: string;
  programId: string;
  isAnnounced?: boolean;
  announcedAt?: Date | null;
}

export interface EnrollmentRecord {
  _id: string;
  classId: string | null;
  currentKstnYear?: number | null;
  entryCycleId?: string;
  lastClassId?: string | null;
  programId: string;
  status: string;
  studentId?: string;
}

interface StudentRecord {
  _id: string;
  avatarStorageKey?: string;
  avatarUrl?: string;
  institutionalCode: string;
  institutionalEmail: string;
  name: string;
}

interface ProfileRecord {
  avatarStorageKey?: string;
  className?: string;
  cohort?: string;
  dateOfBirth?: Date;
  phone?: string;
  placeOfBirth?: string;
  publishedFields?: string[];
  specialization?: string;
}

interface ProgramClassesRepositoryPort {
  countEnrollmentsInClass(classId: string): Promise<number>;
  createAudit(input: {
    action: string;
    actorRole: string;
    actorUserId: string;
    afterState?: unknown | null;
    beforeState?: unknown | null;
    entityId: string;
    entityType: string;
    reason?: string | null;
  }): Promise<unknown>;
  createClass(
    programId: string,
    code: string,
    name: string,
    capacity: number,
  ): Promise<ProgramClassRecord>;
  deleteClass(classId: string, programId: string): Promise<ProgramClassRecord | null>;
  findActiveEnrollment(studentId: string): Promise<EnrollmentRecord | null>;
  findLatestRemovedEnrollment?(studentId: string): Promise<EnrollmentRecord | null>;
  findActiveEnrollmentForStudent(
    programId: string,
    studentId: string,
  ): Promise<EnrollmentRecord | null>;
  findClass(classId: string): Promise<ProgramClassRecord | undefined>;
  findEnrollment(enrollmentId: string): Promise<EnrollmentRecord | undefined>;
  findProfile(studentId: string): Promise<ProfileRecord | null>;
  findProgram(programId: string): Promise<ProgramRecord | undefined>;
  findStudent(studentId: string): Promise<StudentRecord | null>;
  isEnrollmentPublished?(enrollment: EnrollmentRecord): Promise<boolean>;
  listClassEnrollments(
    classId: string,
    page: number,
    limit: number,
    search?: string,
  ): Promise<{
    items: Array<{
      enrollment: EnrollmentRecord;
      evaluationStatus?: 'APPROVED' | 'REJECTED' | 'UNSUBMITTED' | null;
      profile: ProfileRecord | null;
      user: StudentRecord;
    }>;
    total: number;
  }>;
  listClasses(programId: string): Promise<Array<ProgramClassRecord & { memberCount: number }>>;
  unassignUnapprovedStudentsFromClass?(
    programId: string,
    classId: string,
    actorUserId: string,
  ): Promise<{ studentCodes: string[]; unassignedCount: number }>;
  moveEnrollment(
    enrollmentId: string,
    expectedClassId: string | null,
    classId: string | null,
    programId: string,
    unassign?: { actorUserId: string | null },
  ): Promise<EnrollmentRecord | null>;
  updateClass(
    classId: string,
    input: {
      capacity?: number;
      code?: string;
      name?: string;
      isAnnounced?: boolean;
      announcedAt?: Date | null;
    },
    programId: string,
  ): Promise<ProgramClassRecord | null>;
  updateStudent(
    studentId: string,
    input: {
      className?: string;
      dateOfBirth?: Date;
      name?: string;
      phone?: string;
      placeOfBirth?: string;
      publishedFields?: string[];
      specialization?: string;
    },
  ): Promise<unknown>;
}

@Injectable()
export class ProgramClassesService {
  private readonly logger = new Logger(ProgramClassesService.name);

  constructor(
    @Inject(ProgramClassesRepository)
    private readonly repository: ProgramClassesRepositoryPort,
    @Optional()
    private readonly notificationsService?: NotificationsService,
  ) {}

  async listClasses(user: AuthUser, programId: string) {
    const program = await this.getProgram(programId);
    if (user.roleCodes.includes('STUDENT')) {
      const enrollment = await this.repository.findActiveEnrollmentForStudent(programId, user.id);
      if (!enrollment?.classId) {
        return [];
      }
      const isPublished = await this.repository.isEnrollmentPublished?.(enrollment);
      if (isPublished === false) {
        return [];
      }
      const classes = await this.repository.listClasses(programId);
      return classes.filter((item) => item._id === enrollment.classId && item.isAnnounced);
    }
    this.assertCanRead(user, program);
    return this.repository.listClasses(programId);
  }

  async createClass(
    user: AuthUser,
    programId: string,
    input: { adminReason?: string; capacity: number; code: string; name: string },
  ) {
    const program = await this.getProgram(programId);
    this.assertCanManage(user, program);
    this.assertAdminReason(user, input.adminReason);
    const created = await this.repository.createClass(
      programId,
      input.code.trim().toUpperCase(),
      input.name.trim(),
      input.capacity,
    );
    await this.audit(
      user,
      'CREATE_PROGRAM_CLASS',
      'ProgramClass',
      created._id,
      null,
      created,
      input.adminReason,
    );
    return created;
  }

  async updateClass(
    user: AuthUser,
    programId: string,
    classId: string,
    input: { adminReason?: string; capacity?: number; code?: string; name?: string },
  ) {
    const program = await this.getProgram(programId);
    this.assertCanManage(user, program);
    this.assertAdminReason(user, input.adminReason);
    const programClass = await this.getClass(programId, classId);
    if (input.capacity !== undefined) {
      const memberCount = await this.repository.countEnrollmentsInClass(classId);
      if (input.capacity < memberCount) {
        throw new ConflictException({
          code: 'PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT',
          memberCount,
          requestedCapacity: input.capacity,
        });
      }
    }
    const updated = await this.repository.updateClass(
      classId,
      {
        capacity: input.capacity,
        code: input.code?.trim().toUpperCase(),
        name: input.name?.trim(),
      },
      programId,
    );
    if (!updated) {
      throw new NotFoundException('Không tìm thấy lớp.');
    }
    await this.audit(
      user,
      'UPDATE_PROGRAM_CLASS',
      'ProgramClass',
      classId,
      programClass,
      updated,
      input.adminReason,
    );
    return updated;
  }

  async deleteClass(user: AuthUser, programId: string, classId: string, adminReason?: string) {
    const program = await this.getProgram(programId);
    this.assertCanManage(user, program);
    this.assertAdminReason(user, adminReason);
    const programClass = await this.getClass(programId, classId);
    if (await this.repository.countEnrollmentsInClass(classId)) {
      throw new ConflictException('Chỉ có thể xóa lớp khi không còn sinh viên đang hoạt động.');
    }
    await this.repository.deleteClass(classId, programId);
    await this.audit(
      user,
      'DELETE_PROGRAM_CLASS',
      'ProgramClass',
      classId,
      programClass,
      null,
      adminReason,
    );
    return { id: classId };
  }

  async listClassStudents(
    user: AuthUser,
    programId: string,
    classId: string,
    query: { limit?: number; page?: number; q?: string },
  ) {
    const program = await this.getProgram(programId);
    const programClass = await this.getClass(programId, classId);
    await this.assertCanReadClass(user, program, programClass);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const result = await this.repository.listClassEnrollments(
      classId,
      page,
      limit,
      query.q?.trim(),
    );
    const totalPages = Math.ceil(result.total / limit);
    return {
      items: result.items.map((item) => this.presentStudent(user, item)),
      pagination: {
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        limit,
        page,
        total: result.total,
        totalPages,
      },
    };
  }

  async moveEnrollment(
    user: AuthUser,
    programId: string,
    enrollmentId: string,
    input: { adminReason?: string; classId: string | null; expectedClassId: string | null },
  ) {
    const program = await this.getProgram(programId);
    this.assertCanManage(user, program);
    this.assertAdminReason(user, input.adminReason);

    const enrollment = await this.repository.findEnrollment(enrollmentId);
    if (!enrollment || enrollment.programId !== programId || enrollment.status !== 'ACTIVE') {
      throw new NotFoundException('Không tìm thấy sinh viên trúng tuyển đang hoạt động.');
    }
    const previousClassId = enrollment.classId;
    if (input.classId && input.classId !== previousClassId) {
      const programClass = await this.getClass(programId, input.classId);
      const capacity = programClass.capacity;
      if (typeof capacity !== 'number' || !Number.isInteger(capacity) || capacity < 1) {
        throw new ConflictException({ code: 'PROGRAM_CLASS_NOT_CONFIGURED' });
      }
      if ((await this.repository.countEnrollmentsInClass(input.classId)) >= capacity) {
        throw new ConflictException({
          availableSeats: 0,
          code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
          requiredSeats: 1,
        });
      }
    }

    const updated = await this.repository.moveEnrollment(
      enrollmentId,
      input.expectedClassId,
      input.classId,
      programId,
      input.classId === null ? { actorUserId: user.id } : undefined,
    );
    if (!updated) {
      throw new ConflictException('Lớp của sinh viên đã thay đổi, vui lòng tải lại.');
    }
    await this.audit(
      user,
      'MOVE_PROGRAM_ENROLLMENT_CLASS',
      'ProgramEnrollment',
      enrollmentId,
      enrollment,
      updated,
      input.adminReason,
    );

    return updated;
  }

  async updateClassStudent(
    user: AuthUser,
    programId: string,
    classId: string,
    studentId: string,
    input: {
      adminReason?: string;
      dateOfBirth?: string;
      fullName?: string;
      name?: string;
      phone?: string;
    },
  ) {
    const program = await this.getProgram(programId);
    this.assertCanManage(user, program);
    this.assertAdminReason(user, input.adminReason);
    await this.assertStudentInClass(programId, classId, studentId);
    const before = await this.repository.findProfile(studentId);
    // Canonical `fullName` wins; legacy `name` kept for backward compatibility.
    const resolvedName = input.fullName?.trim() || input.name?.trim();
    await this.repository.updateStudent(studentId, {
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
      name: resolvedName,
      phone: input.phone?.trim(),
    });
    const after = await this.repository.findProfile(studentId);
    await this.audit(
      user,
      'UPDATE_CLASS_STUDENT',
      'StudentProfile',
      studentId,
      before,
      after,
      input.adminReason,
    );
    return this.getClassStudent(user, programId, classId, studentId);
  }

  async getClassStudent(user: AuthUser, programId: string, classId: string, studentId: string) {
    const program = await this.getProgram(programId);
    const programClass = await this.getClass(programId, classId);
    await this.assertCanReadClass(user, program, programClass);
    const enrollment = await this.assertStudentInClass(programId, classId, studentId);
    const [student, profile] = await Promise.all([
      this.repository.findStudent(studentId),
      this.repository.findProfile(studentId),
    ]);
    if (!student) {
      throw new NotFoundException('Không tìm thấy sinh viên.');
    }
    return this.presentStudent(user, { enrollment, profile, user: student });
  }

  async getMyProfile(user: AuthUser) {
    this.assertStudent(user);
    const [student, profile, enrollment] = await Promise.all([
      this.repository.findStudent(user.id),
      this.repository.findProfile(user.id),
      this.repository.findActiveEnrollment(user.id),
    ]);
    if (!student) {
      throw new NotFoundException('Không tìm thấy sinh viên.');
    }
    return this.presentStudent(user, {
      enrollment: enrollment ?? {
        _id: '',
        classId: null,
        currentKstnYear: 1,
        programId: '',
        status: 'ACTIVE',
        studentId: user.id,
      },
      profile,
      user: student,
    });
  }

  async updateMyProfile(
    user: AuthUser,
    input: {
      className?: string;
      dateOfBirth?: string;
      phone?: string;
      placeOfBirth?: string;
      publishedFields?: string[];
      specialization?: string;
    },
  ) {
    this.assertStudent(user);
    await this.repository.updateStudent(user.id, {
      className: input.className?.trim(),
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
      phone: input.phone?.trim(),
      placeOfBirth: input.placeOfBirth?.trim(),
      publishedFields: input.publishedFields,
      specialization: input.specialization?.trim(),
    });
    return this.getMyProfile(user);
  }

  /**
   * Minimal class DTO for the student's own enrollment only.
   * Never exposes class capacity totals, admin config, or other programs.
   */
  async getMyClass(user: AuthUser) {
    this.assertStudent(user);
    const enrollment = await this.repository.findActiveEnrollment(user.id);
    if (!enrollment) {
      const removedEnrollment = await this.repository.findLatestRemovedEnrollment?.(user.id);
      if (removedEnrollment) {
        const [program, lastClass] = await Promise.all([
          this.repository.findProgram(removedEnrollment.programId),
          removedEnrollment.lastClassId
            ? this.repository.findClass(removedEnrollment.lastClassId)
            : Promise.resolve(null),
        ]);
        if (program) {
          return {
            class: null,
            enrollmentId: removedEnrollment._id,
            program: {
              code: (program as { code?: string }).code ?? null,
              entryCohortCode: (program as { entryCohortCode?: string }).entryCohortCode ?? null,
              id: program._id,
              name: (program as { name?: string }).name ?? null,
            },
            removedInfo: {
              className: lastClass?.name || 'Lớp học',
              programName: (program as { name?: string }).name || 'Kỹ Sư Tài Năng',
            },
          };
        }
      }
      return { class: null, enrollmentId: null, program: null };
    }
    let programClass: ProgramClassRecord | null = null;
    if (enrollment.classId && typeof this.repository.findClass === 'function') {
      programClass = (await this.repository.findClass(enrollment.classId)) ?? null;
    }
    const isClassAnnounced = Boolean(programClass?.isAnnounced);

    if (!isClassAnnounced) {
      const isPublished = await this.repository.isEnrollmentPublished?.(enrollment);
      if (isPublished === false) {
        return { class: null, enrollmentId: null, program: null };
      }
    }

    const program = await this.repository.findProgram(enrollment.programId);
    if (!program) {
      throw new NotFoundException('Không tìm thấy chương trình của bạn.');
    }
    return {
      class:
        programClass && isClassAnnounced && programClass.programId === program._id
          ? {
              capacity: programClass.capacity ?? null,
              code: programClass.code ?? null,
              id: programClass._id,
              name: programClass.name,
            }
          : null,
      currentKstnYear: enrollment.currentKstnYear ?? 1,
      enrollmentId: enrollment._id,
      isAnnounced: isClassAnnounced,
      program: {
        code: (program as { code?: string }).code ?? null,
        entryCohortCode: (program as { entryCohortCode?: string }).entryCohortCode ?? null,
        id: program._id,
        name: (program as { name?: string }).name ?? null,
      },
    };
  }

  async announceClass(user: AuthUser, programId: string, classId: string) {
    const program = await this.getProgram(programId);
    this.assertCanManage(user, program);
    const programClass = await this.getClass(programId, classId);
    const announcedAt = new Date();
    const updatedClass = await this.repository.updateClass(
      classId,
      { announcedAt, isAnnounced: true },
      programId,
    );

    const { items } = await this.repository.listClassEnrollments(classId, 1, 1000);
    if (this.notificationsService) {
      const programTitle = program.name || 'KSTN';
      for (const item of items) {
        if (item.user?._id) {
          try {
            await this.notificationsService.notifyStudentAddedToClass({
              classCode: programClass.code ?? null,
              classId: programClass._id,
              className: programClass.name || 'Lớp học',
              programId: program._id,
              programName: programTitle,
              studentId: item.user._id.toString(),
            });
          } catch (err) {
            this.logger.warn(`Failed to notify student ${item.user._id}: ${err}`);
          }
        }
      }
    }

    await this.audit(
      user,
      'ANNOUNCE_PROGRAM_CLASS',
      'ProgramClass',
      classId,
      programClass,
      updatedClass,
    );

    return {
      announced: true,
      announcedAt,
      classId,
      isAnnounced: true,
      studentCount: items.length,
    };
  }

  async unassignUnapprovedStudents(user: AuthUser, programId: string, classId: string) {
    const program = await this.getProgram(programId);
    this.assertCanManage(user, program);
    await this.getClass(programId, classId);

    if (typeof this.repository.unassignUnapprovedStudentsFromClass !== 'function') {
      return { studentCodes: [], unassignedCount: 0 };
    }

    const result = await this.repository.unassignUnapprovedStudentsFromClass(
      programId,
      classId,
      user.id,
    );

    await this.audit(
      user,
      'BATCH_UNASSIGN_UNAPPROVED_CLASS_STUDENTS',
      'ProgramClass',
      classId,
      null,
      result,
      `Unassigned ${result.unassignedCount} unapproved students from class`,
    );

    return result;
  }

  /**
   * Members of the student's own class only. Reuses the same
   * published-field masking as the staff class roster.
   */
  async listMyClassMembers(user: AuthUser, query: { limit?: number; page?: number; q?: string }) {
    this.assertStudent(user);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const emptyPagination = {
      hasNextPage: false,
      hasPreviousPage: false,
      limit,
      page,
      total: 0,
      totalPages: 1,
    };
    const enrollment = await this.repository.findActiveEnrollment(user.id);
    if (!enrollment?.classId) {
      return { items: [], pagination: emptyPagination };
    }
    const isPublished = await this.repository.isEnrollmentPublished?.(enrollment);
    if (isPublished === false) {
      return { items: [], pagination: emptyPagination };
    }
    const programClass = await this.repository.findClass(enrollment.classId);
    if (!programClass?.isAnnounced) {
      return { items: [], pagination: emptyPagination };
    }
    const result = await this.repository.listClassEnrollments(
      enrollment.classId,
      page,
      limit,
      query.q?.trim(),
    );
    const totalPages = Math.ceil(result.total / limit) || 1;
    return {
      items: result.items.map((item) =>
        this.presentStudent(user, item, { enforcePrivacyForSelf: true }),
      ),
      pagination: {
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        limit,
        page,
        total: result.total,
        totalPages,
      },
    };
  }

  private async assertStudentInClass(programId: string, classId: string, studentId: string) {
    const enrollment = await this.repository.findActiveEnrollmentForStudent(programId, studentId);
    if (!enrollment || enrollment.classId !== classId) {
      throw new NotFoundException('Sinh viên không thuộc lớp này.');
    }
    return enrollment;
  }

  private async assertCanReadClass(
    user: AuthUser,
    program: ProgramRecord,
    programClass: ProgramClassRecord,
  ) {
    if (user.roleCodes.includes('STUDENT')) {
      const enrollment = await this.repository.findActiveEnrollmentForStudent(program._id, user.id);
      if (enrollment?.classId !== programClass._id) {
        throw new ForbiddenException('Bạn chỉ có thể xem lớp của mình.');
      }
      const isPublished = await this.repository.isEnrollmentPublished?.(enrollment);
      if (isPublished === false) {
        throw new ForbiddenException('Bạn chỉ có thể xem lớp của mình.');
      }
      return;
    }
    this.assertCanRead(user, program);
  }

  private assertCanRead(user: AuthUser, program: ProgramRecord) {
    const allowed =
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      ((user.roleCodes.includes('FACULTY_ADMINISTRATOR') ||
        user.roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')) &&
        user.facultyCodes.includes(program.facultyCode)) ||
      (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) ||
      (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') &&
        user.programIds.includes(program._id));
    if (!allowed) {
      throw new ForbiddenException('Bạn không có quyền xem lớp của chương trình này.');
    }
  }

  private assertCanManage(user: AuthUser, program: ProgramRecord) {
    const allowed =
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) ||
      (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') &&
        user.programIds.includes(program._id));
    if (!allowed) {
      throw new ForbiddenException('Bạn không có quyền quản lý lớp của chương trình này.');
    }
  }

  private assertStudent(user: AuthUser) {
    if (!user.roleCodes.includes('STUDENT')) {
      throw new ForbiddenException('Chỉ sinh viên có thể quản lý thông tin cá nhân.');
    }
  }

  private assertAdminReason(user: AuthUser, reason?: string) {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR') && !reason?.trim()) {
      throw new ForbiddenException('Quản trị viên hệ thống phải nhập lý do thực hiện.');
    }
  }

  private async getProgram(programId: string) {
    const program = await this.repository.findProgram(programId);
    if (!program) {
      throw new NotFoundException('Không tìm thấy chương trình.');
    }
    return program;
  }

  private async getClass(programId: string, classId: string) {
    const programClass = await this.repository.findClass(classId);
    if (!programClass || programClass.programId !== programId) {
      throw new NotFoundException('Không tìm thấy lớp thuộc chương trình.');
    }
    return programClass;
  }

  private presentStudent(
    viewer: AuthUser,
    item: { enrollment: EnrollmentRecord; profile: ProfileRecord | null; user: StudentRecord },
    options: { enforcePrivacyForSelf?: boolean } = {},
  ) {
    const profile = item.profile;
    const self = String(viewer.id) === String(item.user._id);
    const staff = !viewer.roleCodes.includes('STUDENT');
    const allowPrivate = staff || (self && !options.enforcePrivacyForSelf);
    const published = new Set(profile?.publishedFields ?? []);
    const avatarUrl =
      item.user.avatarUrl ??
      (item.user.avatarStorageKey || item.profile?.avatarStorageKey
        ? `/api/auth/avatar/${item.user._id}`
        : null);
    return {
      classId: item.enrollment.classId,
      currentKstnYear: (item.enrollment as any).currentKstnYear ?? 1,
      evaluationStatus: (item as any).evaluationStatus ?? null,
      avatarUrl,
      enrollmentId: item.enrollment._id,
      id: item.user._id,
      name: item.user.name,
      studentCode: item.user.institutionalCode,
      className: profile?.className ?? null,
      cohort: profile?.cohort ?? null,
      publishedFields: profile?.publishedFields ?? [],
      specialization: profile?.specialization ?? null,
      ...(allowPrivate || published.has('institutionalEmail')
        ? { institutionalEmail: item.user.institutionalEmail }
        : {}),
      ...(allowPrivate || published.has('phone') ? { phone: profile?.phone ?? null } : {}),
      ...(allowPrivate || published.has('dateOfBirth')
        ? { dateOfBirth: profile?.dateOfBirth?.toISOString().slice(0, 10) ?? null }
        : {}),
      ...(allowPrivate || published.has('placeOfBirth')
        ? { placeOfBirth: profile?.placeOfBirth ?? null }
        : {}),
    };
  }

  private async audit(
    user: AuthUser,
    action: string,
    entityType: string,
    entityId: string,
    beforeState: unknown | null,
    afterState: unknown | null,
    reason?: string,
  ) {
    await this.repository.createAudit({
      action,
      actorRole: user.roleCodes[0] ?? 'SYSTEM_ADMINISTRATOR',
      actorUserId: user.id,
      afterState,
      beforeState,
      entityId,
      entityType,
      reason: reason?.trim() || null,
    });
  }
}
