import type { AuthUser, RoleCode } from '../../../src/auth/auth.types';
import { ROLE_BASE_PERMISSIONS } from '../../../src/auth/rbac.types';

/**
 * Exact live RBAC matrix snapshot from MongoDB across all 8 roles.
 */
export const LIVE_ROLE_MATRIX: Record<
  RoleCode,
  { scopeType: string; permissions: Array<{ permissionCode: string; scope: string }> }
> = {
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    scopeType: 'ALL',
    permissions: [
      'COORDINATOR_READ',
      'CRITERIA_READ',
      'FACULTY_READ',
      'MAJOR_READ',
      'PROGRAM_CYCLE_READ',
      'PROGRAM_READ',
      'PROPOSAL_APPROVE',
      'PROPOSAL_READ',
      'STUDENT_READ',
    ].map((permissionCode) => ({ permissionCode, scope: 'ALL' })),
  },
  FACULTY_ADMINISTRATOR: {
    scopeType: 'FACULTY',
    permissions: [
      'COORDINATOR_READ',
      'FACULTY_READ',
      'MAJOR_READ',
      'PROGRAM_CYCLE_READ',
      'PROGRAM_READ',
      'ROLE_READ',
      'STUDENT_READ',
      'STUDENT_UPDATE',
    ].map((permissionCode) => ({ permissionCode, scope: 'FACULTY' })),
  },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    scopeType: 'FACULTY',
    permissions: [
      'COORDINATOR_READ',
      'CRITERIA_READ',
      'FACULTY_CREATE',
      'FACULTY_DELETE',
      'FACULTY_READ',
      'FACULTY_UPDATE',
      'MAJOR_READ',
      'PROGRAM_CYCLE_READ',
      'PROGRAM_READ',
      'PROPOSAL_CREATE',
      'PROPOSAL_READ',
      'STUDENT_READ',
    ].map((permissionCode) => ({ permissionCode, scope: 'FACULTY' })),
  },
  KSTN_PROGRAM_COORDINATOR: {
    scopeType: 'MAJOR',
    permissions: [
      { permissionCode: 'ACHIEVEMENT_READ', scope: 'MAJOR' },
      { permissionCode: 'CRITERIA_CREATE', scope: 'MAJOR' },
      { permissionCode: 'CRITERIA_DELETE', scope: 'MAJOR' },
      { permissionCode: 'CRITERIA_READ', scope: 'MAJOR' },
      { permissionCode: 'CRITERIA_UPDATE', scope: 'MAJOR' },
      { permissionCode: 'FACULTY_READ', scope: 'MAJOR' },
      { permissionCode: 'MAJOR_READ', scope: 'MAJOR' },
      { permissionCode: 'PROGRAM_CYCLE_APPROVE', scope: 'MAJOR' },
      { permissionCode: 'PROGRAM_CYCLE_READ', scope: 'MAJOR' },
      { permissionCode: 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR', scope: 'OWN' },
      { permissionCode: 'PROGRAM_READ', scope: 'MAJOR' },
      { permissionCode: 'PROPOSAL_CREATE', scope: 'MAJOR' },
      { permissionCode: 'PROPOSAL_READ', scope: 'MAJOR' },
      { permissionCode: 'STUDENT_CREATE', scope: 'MAJOR' },
      { permissionCode: 'STUDENT_DELETE', scope: 'MAJOR' },
      { permissionCode: 'STUDENT_READ', scope: 'MAJOR' },
      { permissionCode: 'STUDENT_UPDATE', scope: 'MAJOR' },
    ],
  },
  MAJOR_HEAD: {
    scopeType: 'MAJOR',
    permissions: [
      'COORDINATOR_CREATE',
      'COORDINATOR_DELETE',
      'COORDINATOR_READ',
      'COORDINATOR_UPDATE',
      'CRITERIA_CREATE',
      'CRITERIA_DELETE',
      'CRITERIA_READ',
      'CRITERIA_UPDATE',
      'FACULTY_READ',
      'MAJOR_CREATE',
      'MAJOR_DELETE',
      'MAJOR_READ',
      'MAJOR_UPDATE',
      'PROGRAM_CREATE',
      'PROGRAM_CYCLE_APPROVE',
      'PROGRAM_CYCLE_CREATE',
      'PROGRAM_CYCLE_DELETE',
      'PROGRAM_CYCLE_READ',
      'PROGRAM_CYCLE_UPDATE',
      'PROGRAM_DELETE',
      'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
      'PROGRAM_READ',
      'PROGRAM_UPDATE',
      'PROPOSAL_CREATE',
      'PROPOSAL_READ',
      'STUDENT_CREATE',
      'STUDENT_DELETE',
      'STUDENT_READ',
      'STUDENT_UPDATE',
    ].map((permissionCode) => ({ permissionCode, scope: 'MAJOR' })),
  },
  SCHOOL_LEADERSHIP: {
    scopeType: 'ALL',
    permissions: [
      'COORDINATOR_READ',
      'CRITERIA_READ',
      'FACULTY_READ',
      'MAJOR_READ',
      'PROGRAM_CYCLE_APPROVE',
      'PROGRAM_CYCLE_READ',
      'PROGRAM_READ',
      'PROPOSAL_APPROVE',
      'PROPOSAL_READ',
      'STUDENT_READ',
    ].map((permissionCode) => ({ permissionCode, scope: 'ALL' })),
  },
  STUDENT: {
    scopeType: 'OWN',
    permissions: [
      'ACHIEVEMENT_CREATE',
      'ACHIEVEMENT_DELETE',
      'ACHIEVEMENT_READ',
      'ACHIEVEMENT_UPDATE',
    ].map((permissionCode) => ({ permissionCode, scope: 'OWN' })),
  },
  SYSTEM_ADMINISTRATOR: {
    scopeType: 'ALL',
    permissions: ROLE_BASE_PERMISSIONS.SYSTEM_ADMINISTRATOR.map((permissionCode) => ({
      permissionCode,
      scope: 'ALL',
    })),
  },
};

export function makeLiveUser(role: RoleCode, overrides: Partial<AuthUser> = {}): AuthUser {
  const isMajor = role === 'MAJOR_HEAD' || role === 'KSTN_PROGRAM_COORDINATOR';
  const isStudent = role === 'STUDENT';
  return {
    id: `user-${role.toLowerCase()}`,
    institutionalCode: `${role.toLowerCase()}.demo`,
    name: `Demo ${role}`,
    email: `${role.toLowerCase()}@iuh.edu.vn`,
    roleCodes: [role],
    permissions: LIVE_ROLE_MATRIX[role].permissions.map((p) => p.permissionCode),
    facultyCodes: isStudent ? [] : ['FIT'],
    majorCodes: isMajor ? ['SE'] : [],
    programIds: [],
    createdAt: null,
    ...overrides,
  };
}
