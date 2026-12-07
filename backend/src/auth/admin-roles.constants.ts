import type { RoleCode } from './auth.types';

/**
 * Shared management-role set for administrative namespaces
 * (programs/classes, cycles, scoring, reviewer, users, coordinators, permissions).
 * STUDENT is intentionally excluded: students only use dedicated `/student/*`
 * and `/student-profiles/*` endpoints. `@RequirePermission(...)` keeps
 * controlling the action and scope inside these roles.
 */
export const ADMIN_ROLE_CODES: readonly RoleCode[] = [
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'KSTN_PROGRAM_COORDINATOR',
  'MAJOR_HEAD',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
  'SYSTEM_ADMINISTRATOR',
] as const;

export function isStaffRoleCode(role: string): boolean {
  return Boolean(role) && role !== 'STUDENT';
}
