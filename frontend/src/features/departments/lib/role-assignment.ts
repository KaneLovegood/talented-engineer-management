import type { RoleCode } from '@/features/auth/types/auth.types';

const ROLE_AUTHORITY: Record<RoleCode, number> = {
  SYSTEM_ADMINISTRATOR: 100,
  SCHOOL_LEADERSHIP: 80,
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 70,
  FACULTY_LEADERSHIP_REPRESENTATIVE: 60,
  FACULTY_ADMINISTRATOR: 50,
  MAJOR_HEAD: 40,
  KSTN_PROGRAM_COORDINATOR: 30,
  STUDENT: 0,
};

function highestAuthority(roleCodes: readonly string[]): number {
  return roleCodes.reduce(
    (highest, roleCode) => Math.max(highest, ROLE_AUTHORITY[roleCode as RoleCode] ?? -1),
    -1,
  );
}

export function canAssignStaffRole(
  actorRoleCodes: readonly string[],
  targetRoleCode: string,
): boolean {
  if (actorRoleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return targetRoleCode !== 'STUDENT' && targetRoleCode !== 'SYSTEM_ADMINISTRATOR';
  }

  const targetAuthority = ROLE_AUTHORITY[targetRoleCode as RoleCode];
  return (
    targetRoleCode !== 'SYSTEM_ADMINISTRATOR' &&
    targetRoleCode !== 'STUDENT' &&
    targetAuthority !== undefined &&
    highestAuthority(actorRoleCodes) > targetAuthority
  );
}

export function canManageAccountRole(
  actorRoleCodes: readonly string[],
  currentRoleCode: string,
): boolean {
  return canAssignStaffRole(actorRoleCodes, currentRoleCode);
}
