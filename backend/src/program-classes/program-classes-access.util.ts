import { ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import type {
  EnrollmentRecord,
  ProfileRecord,
  ProgramRecord,
  StudentRecord,
} from './program-classes.service';

export function isCoordinatorInProgramScope(
  user: AuthUser,
  program: ProgramRecord,
  allowMajorFallbackWithAssignments: boolean,
): boolean {
  if (!user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
    return false;
  }
  if (user.programIds.includes(program._id)) {
    return true;
  }
  if (allowMajorFallbackWithAssignments || user.programIds.length === 0) {
    return user.majorCodes.includes(program.majorCode);
  }
  return false;
}

export function assertCanReadProgramClass(user: AuthUser, program: ProgramRecord): void {
  const allowed =
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
    user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
    ((user.roleCodes.includes('FACULTY_ADMINISTRATOR') ||
      user.roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')) &&
      user.facultyCodes.includes(program.facultyCode)) ||
    (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) ||
    isCoordinatorInProgramScope(user, program, true);
  if (!allowed) {
    throw new ForbiddenException('Bạn không có quyền xem lớp của chương trình này.');
  }
}

export function assertCanManageProgramClass(user: AuthUser, program: ProgramRecord): void {
  const allowed =
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) ||
    isCoordinatorInProgramScope(user, program, false);
  if (!allowed) {
    throw new ForbiddenException('Bạn không có quyền quản lý lớp của chương trình này.');
  }
}

export function assertStudentOnly(user: AuthUser): void {
  if (!user.roleCodes.includes('STUDENT')) {
    throw new ForbiddenException('Chỉ sinh viên có thể quản lý thông tin cá nhân.');
  }
}

export function assertSystemAdminReason(user: AuthUser, reason?: string): void {
  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR') && !reason?.trim()) {
    throw new ForbiddenException('Quản trị viên hệ thống phải nhập lý do thực hiện.');
  }
}

export function presentClassStudentRecord(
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
    (item.user.avatarStorageKey ? `/api/auth/avatar/${item.user._id}` : null);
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
