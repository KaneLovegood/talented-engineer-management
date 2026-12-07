import { SYSTEM_PERMISSIONS } from './system-permissions.data';

export { SYSTEM_PERMISSIONS };

export const SCOPE_TYPES = ['ALL', 'FACULTY', 'MAJOR', 'PROGRAM', 'OWN'] as const;
export type ScopeType = (typeof SCOPE_TYPES)[number];

export const ROLE_DEFAULT_SCOPES: Record<string, ScopeType> = {
  SYSTEM_ADMINISTRATOR: 'ALL',
  SCHOOL_LEADERSHIP: 'ALL',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'ALL',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'FACULTY',
  FACULTY_ADMINISTRATOR: 'FACULTY',
  MAJOR_HEAD: 'MAJOR',
  KSTN_PROGRAM_COORDINATOR: 'MAJOR',
  STUDENT: 'OWN',
};

export const OWNERSHIP_POLICIES = ['OWN'] as const;
export type OwnershipPolicy = (typeof OWNERSHIP_POLICIES)[number];

export interface UserScopeAssignment {
  scopeId: string; // '*', 'FIT', 'SE', 'FIT_SE_K18'
  scopeType: ScopeType;
}

export const RBAC_SCOPES = ['ALL', 'FACULTY', 'MAJOR', 'OWN'] as const;
export type RbacScope = (typeof RBAC_SCOPES)[number];

export const RBAC_ACTIONS = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export const RBAC_RESOURCES = [
  'PROGRAM',
  'CRITERIA',
  'ACHIEVEMENT',
  'PROGRAM_CYCLE',
  'PROPOSAL',
  'COORDINATOR',
  'USER',
  'ROLE',
  'SYSTEM_CONFIG',
  'SEO_CONFIG',
  'FACULTY',
  'MAJOR',
  'STUDENT',
] as const;
export type RbacResource = (typeof RBAC_RESOURCES)[number];

export interface PermissionDefinition {
  action: RbacAction;
  code: string;
  description: string;
  name: string;
  resource: RbacResource;
}

export const ROLE_BASE_PERMISSIONS: Record<string, string[]> = {
  SYSTEM_ADMINISTRATOR: SYSTEM_PERMISSIONS.map((p) => p.code),
  SCHOOL_LEADERSHIP: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'PROPOSAL_READ',
    'PROPOSAL_APPROVE',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'STUDENT_READ',
  ],
  ACADEMIC_AFFAIRS_REPRESENTATIVE: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'PROPOSAL_READ',
    'PROPOSAL_APPROVE',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'FACULTY_CREATE',
    'FACULTY_UPDATE',
    'FACULTY_DELETE',
    'MAJOR_READ',
    'MAJOR_CREATE',
    'MAJOR_UPDATE',
    'MAJOR_DELETE',
    'STUDENT_READ',
  ],
  FACULTY_LEADERSHIP_REPRESENTATIVE: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'PROPOSAL_READ',
    'PROPOSAL_CREATE',
    'COORDINATOR_READ',
    'USER_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'STUDENT_READ',
  ],
  FACULTY_ADMINISTRATOR: [
    'PROGRAM_READ',
    'CRITERIA_READ',
    'ACHIEVEMENT_READ',
    'PROGRAM_CYCLE_READ',
    'PROPOSAL_READ',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
    'COORDINATOR_DELETE',
    'USER_READ',
    'USER_CREATE',
    'USER_UPDATE',
    'USER_DELETE',
    'ROLE_READ',
    'FACULTY_READ',
    'FACULTY_CREATE',
    'FACULTY_UPDATE',
    'FACULTY_DELETE',
    'MAJOR_READ',
    'MAJOR_CREATE',
    'MAJOR_UPDATE',
    'MAJOR_DELETE',
    'STUDENT_READ',
    'STUDENT_UPDATE',
  ],
  MAJOR_HEAD: [
    'PROGRAM_READ',
    'PROGRAM_CREATE',
    'PROGRAM_UPDATE',
    'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
    'PROGRAM_DELETE',
    'CRITERIA_READ',
    'CRITERIA_CREATE',
    'CRITERIA_UPDATE',
    'CRITERIA_DELETE',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_CREATE',
    'PROGRAM_CYCLE_UPDATE',
    'PROGRAM_CYCLE_DELETE',
    'PROGRAM_CYCLE_APPROVE',
    'PROPOSAL_READ',
    'PROPOSAL_CREATE',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
    'COORDINATOR_DELETE',
    'ACHIEVEMENT_READ',
    'USER_READ',
    'USER_UPDATE',
    'FACULTY_READ',
    'FACULTY_CREATE',
    'FACULTY_UPDATE',
    'FACULTY_DELETE',
    'MAJOR_READ',
    'MAJOR_CREATE',
    'MAJOR_UPDATE',
    'MAJOR_DELETE',
    'STUDENT_READ',
    'STUDENT_CREATE',
    'STUDENT_UPDATE',
    'STUDENT_DELETE',
  ],
  KSTN_PROGRAM_COORDINATOR: [
    'PROGRAM_READ',
    'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
    'CRITERIA_READ',
    'CRITERIA_CREATE',
    'CRITERIA_UPDATE',
    'CRITERIA_DELETE',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_CYCLE_APPROVE',
    'PROPOSAL_READ',
    'PROPOSAL_CREATE',
    'ACHIEVEMENT_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'STUDENT_READ',
    'STUDENT_CREATE',
    'STUDENT_UPDATE',
    'STUDENT_DELETE',
  ],
  STUDENT: ['ACHIEVEMENT_READ', 'ACHIEVEMENT_CREATE', 'ACHIEVEMENT_UPDATE', 'ACHIEVEMENT_DELETE'],
};

/**
 * Calculates effective permissions by finding the intersection:
 * delegation.permissions ⊆ role.basePermissions
 */
export function calculateEffectivePermissions(
  basePermissions: string[],
  delegatedPermissions?: string[],
): string[] {
  if (!delegatedPermissions || delegatedPermissions.length === 0) {
    return basePermissions;
  }
  const baseSet = new Set(basePermissions);
  return delegatedPermissions.filter((p) => baseSet.has(p));
}
