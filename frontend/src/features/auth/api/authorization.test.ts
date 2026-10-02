import { describe, expect, it } from 'vitest';

import { canAccessDashboardPath } from '@/features/auth/authorization';

describe('dashboard page authorization', () => {
  it('allows access based on userPermissions and restricts achievements to student only', () => {
    expect(
      canAccessDashboardPath(['STUDENT'], '/dashboard/achievements', ['ACHIEVEMENT_READ']),
    ).toBe(true);
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/achievements', [])).toBe(true);
    expect(canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/users', [])).toBe(false);
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/achievements', [
        'ACHIEVEMENT_READ',
      ]),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/achievements', ['ACHIEVEMENT_READ']),
    ).toBe(false);
  });

  it('protects program creation more narrowly than the program list', () => {
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/programs', ['PROGRAM_READ']),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/programs/new', [
        'PROGRAM_READ',
      ]),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/programs/new', [
        'PROGRAM_READ',
        'PROGRAM_CREATE',
      ]),
    ).toBe(true);
  });

  it('fails closed for an unregistered dashboard page', () => {
    expect(
      canAccessDashboardPath(['SYSTEM_ADMINISTRATOR'], '/dashboard/unregistered', ['USER_READ']),
    ).toBe(false);
  });

  it('allows every valid student route and nothing else', () => {
    const validStudentPaths = [
      '/dashboard',
      '/dashboard/cycles',
      '/dashboard/cycles/abc',
      '/dashboard/applications',
      '/dashboard/achievements',
      '/dashboard/achievements/declare',
      '/dashboard/my-class',
      '/dashboard/my-class/members',
      '/dashboard/profile',
      '/dashboard/settings',
    ];
    for (const path of validStudentPaths) {
      expect(canAccessDashboardPath(['STUDENT'], path, [])).toBe(true);
    }
  });

  it('returns 404-style denial for students on every admin route and child', () => {
    const adminPaths = [
      '/dashboard/admission-cycles',
      '/dashboard/admission-cycles/new',
      '/dashboard/admission-cycles/abc',
      '/dashboard/admission-cycles/abc/applications',
      '/dashboard/programs',
      '/dashboard/programs/new',
      '/dashboard/programs/abc',
      '/dashboard/programs/abc/classes/def',
      '/dashboard/scoring',
      '/dashboard/scoring/abc',
      '/dashboard/users',
      '/dashboard/permissions',
      '/dashboard/roles',
      '/dashboard/coordinators',
      '/dashboard/reviewer-assignments',
    ];
    for (const path of adminPaths) {
      expect(canAccessDashboardPath(['STUDENT'], path, [])).toBe(false);
    }
  });

  it('fails closed for lookalike prefixes and unknown routes', () => {
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/programs-extra', [])).toBe(false);
    expect(
      canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/programs-extra', ['PROGRAM_READ']),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['SYSTEM_ADMINISTRATOR'], '/dashboard/unknown', ['PROGRAM_READ']),
    ).toBe(false);
  });

  it('requires staff to hold the matching permission once loaded', () => {
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/admission-cycles', []),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/admission-cycles', [
        'PROGRAM_CYCLE_READ',
      ]),
    ).toBe(true);
  });

  it('fails closed when staff permissions is null or undefined for protected route', () => {
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/admission-cycles', null),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['SCHOOL_LEADERSHIP'], '/dashboard/admission-cycles', undefined),
    ).toBe(false);
  });
});
