import { describe, expect, it } from 'vitest';

import { canAccessDashboardPath } from '@/features/auth/authorization';
import { ROLE_CODES } from '@/features/auth/types/auth.types';

describe('dashboard page authorization', () => {
  it('allows access to student allowed paths without RBAC permission restrictions', () => {
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/achievements', [])).toBe(true);
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/cycles', [])).toBe(true);
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/final-results', [])).toBe(true);
    expect(canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/achievements', ['ACHIEVEMENT_READ'])).toBe(false);
    expect(canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/achievements', ['ACHIEVEMENT_READ'])).toBe(false);
  });

  it('allows all 8 roles to access /dashboard/settings without business permissions', () => {
    for (const role of ROLE_CODES) {
      expect(canAccessDashboardPath([role], '/dashboard/settings', [])).toBe(true);
      expect(canAccessDashboardPath([role], '/dashboard/settings', null)).toBe(true);
    }
  });

  it('protects program creation more narrowly than the program list', () => {
    expect(canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/programs', ['PROGRAM_READ'])).toBe(true);
    expect(canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/programs/new', ['PROGRAM_READ'])).toBe(false);
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/programs/new', [
        'PROGRAM_READ',
        'PROGRAM_CREATE',
      ]),
    ).toBe(true);
  });

  it('fails closed for an unregistered dashboard page across roles', () => {
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/unregistered', [])).toBe(false);
    expect(canAccessDashboardPath(['SYSTEM_ADMINISTRATOR'], '/dashboard/unregistered', ['USER_READ'])).toBe(false);
    expect(canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/unknown-page', [])).toBe(false);
  });
});
