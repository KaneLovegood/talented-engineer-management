import type { RoleCode } from '@/features/auth/types/auth.types';

export const isUniversityLevelRole = (role: string): boolean =>
  role === 'SYSTEM_ADMINISTRATOR' ||
  role === 'SCHOOL_LEADERSHIP' ||
  role === 'ACADEMIC_AFFAIRS_REPRESENTATIVE';

export const isFacultyLevelRole = (role: string): boolean =>
  role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE';

export const isMajorLevelRole = (role: string): boolean =>
  role === 'MAJOR_HEAD' || role === 'KSTN_PROGRAM_COORDINATOR';

export interface UserDepartmentScopeEvaluation {
  canManageFaculties: boolean;
  canManageMajors: boolean;
  canManageStudents: boolean;
  isAllScope: boolean;
  isFacultyScope: boolean;
  isMajorScope: boolean;
}

export function evaluateUserDepartmentScope(
  user:
    | {
        facultyCodes?: string[];
        majorCodes?: string[];
        permissions?: string[];
        roleCodes?: ReadonlyArray<RoleCode | string>;
      }
    | null
    | undefined,
  isSystemAdmin: boolean,
): UserDepartmentScopeEvaluation {
  const roleCodes = user?.roleCodes ?? [];
  const permissions = user?.permissions ?? [];

  const isAllScope = isSystemAdmin || roleCodes.some(isUniversityLevelRole);
  const isFacultyScope = !isAllScope && roleCodes.some(isFacultyLevelRole);
  const isMajorScope = !isAllScope && !isFacultyScope && roleCodes.some(isMajorLevelRole);

  const hasMajorCreate = isSystemAdmin || permissions.includes('MAJOR_CREATE');

  // Can manage faculties: strictly SYSTEM_ADMINISTRATOR
  const canManageFaculties = isSystemAdmin;

  // Can manage majors: SYSTEM_ADMINISTRATOR or FACULTY_ADMINISTRATOR with MAJOR_CREATE
  const canManageMajors =
    isSystemAdmin || (roleCodes.includes('FACULTY_ADMINISTRATOR') && hasMajorCreate);

  // Can manage students: SYSTEM_ADMINISTRATOR, FACULTY_ADMINISTRATOR, or MAJOR_HEAD with MAJOR_CREATE
  // (SCHOOL_LEADERSHIP and ACADEMIC_AFFAIRS_REPRESENTATIVE are view-only)
  const canManageStudents =
    isSystemAdmin ||
    ((roleCodes.includes('FACULTY_ADMINISTRATOR') || roleCodes.includes('MAJOR_HEAD')) &&
      hasMajorCreate);

  return {
    canManageFaculties,
    canManageMajors,
    canManageStudents,
    isAllScope,
    isFacultyScope,
    isMajorScope,
  };
}
