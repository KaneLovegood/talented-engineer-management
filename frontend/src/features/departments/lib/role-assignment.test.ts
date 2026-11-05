import { describe, expect, it } from 'vitest';

import { canAssignStaffRole, canManageAccountRole } from './role-assignment';

describe('role assignment policy', () => {
  it('lets a major head assign the coordinator role but not a faculty role', () => {
    expect(canAssignStaffRole(['MAJOR_HEAD'], 'KSTN_PROGRAM_COORDINATOR')).toBe(true);
    expect(canAssignStaffRole(['MAJOR_HEAD'], 'FACULTY_ADMINISTRATOR')).toBe(false);
  });

  it('prevents non-system roles from managing peers or system administrators', () => {
    expect(canManageAccountRole(['FACULTY_ADMINISTRATOR'], 'FACULTY_ADMINISTRATOR')).toBe(false);
    expect(canManageAccountRole(['SCHOOL_LEADERSHIP'], 'SYSTEM_ADMINISTRATOR')).toBe(false);
  });

  it('lets a system administrator manage every staff role', () => {
    expect(canAssignStaffRole(['SYSTEM_ADMINISTRATOR'], 'SCHOOL_LEADERSHIP')).toBe(true);
    expect(canManageAccountRole(['SYSTEM_ADMINISTRATOR'], 'MAJOR_HEAD')).toBe(true);
  });
});
