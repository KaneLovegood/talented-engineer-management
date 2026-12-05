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
  canCreateFaculties: boolean;
  canCreateMajors: boolean;
  canCreateStudents: boolean;
  canDeleteFaculties: boolean;
  canDeleteMajors: boolean;
  canDeleteStudents: boolean;
  canManageFaculties: boolean;
  canManageMajors: boolean;
  canManageStudents: boolean;
  canUpdateFaculties: boolean;
  canUpdateMajors: boolean;
  canUpdateStudents: boolean;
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

  // Faculty, Major, and Student CRUD permissions are driven directly by RBAC.
  const canCreateFaculties = isSystemAdmin || permissions.includes('FACULTY_CREATE');
  const canUpdateFaculties = isSystemAdmin || permissions.includes('FACULTY_UPDATE');
  const canDeleteFaculties = isSystemAdmin || permissions.includes('FACULTY_DELETE');
  const canManageFaculties = canCreateFaculties || canUpdateFaculties || canDeleteFaculties;

  const canCreateMajors = isSystemAdmin || permissions.includes('MAJOR_CREATE');
  const canUpdateMajors = isSystemAdmin || permissions.includes('MAJOR_UPDATE');
  const canDeleteMajors = isSystemAdmin || permissions.includes('MAJOR_DELETE');
  const canManageMajors = canCreateMajors || canUpdateMajors || canDeleteMajors;

  const canCreateStudents = isSystemAdmin || permissions.includes('STUDENT_CREATE');
  const canUpdateStudents = isSystemAdmin || permissions.includes('STUDENT_UPDATE');
  const canDeleteStudents = isSystemAdmin || permissions.includes('STUDENT_DELETE');
  const canManageStudents = canCreateStudents || canUpdateStudents || canDeleteStudents;

  return {
    canCreateFaculties,
    canCreateMajors,
    canCreateStudents,
    canDeleteFaculties,
    canDeleteMajors,
    canDeleteStudents,
    canManageFaculties,
    canManageMajors,
    canManageStudents,
    canUpdateFaculties,
    canUpdateMajors,
    canUpdateStudents,
    isAllScope,
    isFacultyScope,
    isMajorScope,
  };
}
