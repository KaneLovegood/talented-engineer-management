import { describe, expect, it } from 'vitest';

import { canAccessDashboardPath, canRoleAccessDashboardPath } from '@/features/auth/authorization';

describe('dashboard page authorization', () => {
  it.each([
    'MAJOR_HEAD',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    'SCHOOL_LEADERSHIP',
    'FACULTY_LEADERSHIP_REPRESENTATIVE',
    'CUSTOM_STAFF',
  ])('requires faculty read permission for %s regardless of other read permissions', (role) => {
    const otherPermissions = ['PROGRAM_READ', 'MAJOR_READ', 'STUDENT_READ', 'USER_READ'];
    for (const path of [
      '/dashboard/departments/faculties',
      '/dashboard/departments/faculties/FIT',
    ]) {
      expect(canAccessDashboardPath([role], path, otherPermissions)).toBe(false);
      expect(canAccessDashboardPath([role], path, [...otherPermissions, 'FACULTY_READ'])).toBe(
        true,
      );
      expect(canAccessDashboardPath([role], path, [])).toBe(false);
    }
  });

  it('allows every role to customize its own appearance without system permissions', () => {
    for (const role of ['STUDENT', 'MAJOR_HEAD', 'FACULTY_ADMINISTRATOR', 'SYSTEM_ADMINISTRATOR']) {
      expect(canAccessDashboardPath([role], '/dashboard/system-config/appearance', [])).toBe(true);
      expect(canRoleAccessDashboardPath([role], '/dashboard/system-config/appearance')).toBe(true);
    }
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/system-config', [])).toBe(false);
    expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/system-config')).toBe(false);
    expect(canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/system-config', [])).toBe(false);
  });
  it('allows access based on userPermissions and restricts achievements to student only', () => {
    expect(
      canAccessDashboardPath(['STUDENT'], '/dashboard/achievements', ['ACHIEVEMENT_READ']),
    ).toBe(true);
    expect(canAccessDashboardPath(['STUDENT'], '/dashboard/achievements', [])).toBe(false);
    expect(
      canAccessDashboardPath(['STUDENT'], '/dashboard/achievements/declare', [
        'ACHIEVEMENT_CREATE',
      ]),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['STUDENT'], '/dashboard/achievements/declare', ['ACHIEVEMENT_READ']),
    ).toBe(false);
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

  it('protects template creation with CRITERIA_CREATE and supports custom staff roles', () => {
    expect(
      canAccessDashboardPath(['KSTN_PROGRAM_COORDINATOR'], '/dashboard/templates', [
        'CRITERIA_READ',
      ]),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['KSTN_PROGRAM_COORDINATOR'], '/dashboard/templates/new', [
        'CRITERIA_READ',
      ]),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['KSTN_PROGRAM_COORDINATOR'], '/dashboard/templates/new', [
        'CRITERIA_READ',
        'CRITERIA_CREATE',
      ]),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['QA_CUSTOM_ROLE'], '/dashboard/programs', ['PROGRAM_READ']),
    ).toBe(true);
    expect(canAccessDashboardPath(['QA_CUSTOM_ROLE'], '/dashboard/my-class', [])).toBe(false);
    expect(canRoleAccessDashboardPath(['QA_CUSTOM_ROLE'], '/dashboard/programs')).toBe(true);
    expect(canRoleAccessDashboardPath(['QA_CUSTOM_ROLE'], '/dashboard/my-class')).toBe(false);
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

  it('allows access to final results with either PROPOSAL_READ or PROPOSAL_APPROVE', () => {
    expect(
      canAccessDashboardPath(['ACADEMIC_AFFAIRS_REPRESENTATIVE'], '/dashboard/final-results', [
        'PROPOSAL_APPROVE',
      ]),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['ACADEMIC_AFFAIRS_REPRESENTATIVE'], '/dashboard/final-results', [
        'PROPOSAL_READ',
      ]),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['ACADEMIC_AFFAIRS_REPRESENTATIVE'], '/dashboard/final-results', [
        'PROGRAM_CYCLE_READ',
      ]),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['ACADEMIC_AFFAIRS_REPRESENTATIVE'], '/dashboard/final-results', [
        'PROGRAM_READ',
      ]),
    ).toBe(false);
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
      expect(
        canAccessDashboardPath(['STUDENT'], path, ['ACHIEVEMENT_READ', 'ACHIEVEMENT_CREATE']),
      ).toBe(true);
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
      '/dashboard/departments',
      '/dashboard/departments/faculties',
      '/dashboard/departments/majors',
      '/dashboard/departments/students',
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

  it('routes academic-management pages using their current granular permissions', () => {
    expect(canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/departments', ['USER_READ'])).toBe(
      true,
    );
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/departments', ['PROGRAM_READ']),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/departments/faculties', [
        'PROGRAM_READ',
      ]),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/departments/faculties', [
        'FACULTY_READ',
      ]),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/departments/majors', ['USER_READ']),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/departments/majors', ['MAJOR_READ']),
    ).toBe(true);
    expect(
      canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/departments/students', ['MAJOR_READ']),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/departments/students', ['STUDENT_READ']),
    ).toBe(true);
    expect(canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/departments', ['STUDENT_READ'])).toBe(
      true,
    );
    expect(canAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/departments', [])).toBe(false);
  });

  it('fails closed when staff permissions is null or undefined for protected route', () => {
    expect(
      canAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/admission-cycles', null),
    ).toBe(false);
    expect(
      canAccessDashboardPath(['SCHOOL_LEADERSHIP'], '/dashboard/admission-cycles', undefined),
    ).toBe(false);
  });

  describe('canRoleAccessDashboardPath (proxy optimistic routing)', () => {
    it('allows staff roles to access staff routes before permissions are loaded', () => {
      const staffRoles = [
        'FACULTY_ADMINISTRATOR',
        'MAJOR_HEAD',
        'KSTN_PROGRAM_COORDINATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'SCHOOL_LEADERSHIP',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'SYSTEM_ADMINISTRATOR',
      ] as const;

      for (const role of staffRoles) {
        expect(canRoleAccessDashboardPath([role], '/dashboard/programs')).toBe(true);
        expect(canRoleAccessDashboardPath([role], '/dashboard/admission-cycles')).toBe(true);
        expect(canRoleAccessDashboardPath([role], '/dashboard/cycles')).toBe(true);
        expect(canRoleAccessDashboardPath([role], '/dashboard/applications')).toBe(true);
        expect(canRoleAccessDashboardPath([role], '/dashboard/calendar')).toBe(true);
        expect(canAccessDashboardPath([role], '/dashboard/calendar', [])).toBe(true);
      }
    });

    it('prevents staff from accessing student-only routes', () => {
      expect(canRoleAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/my-class')).toBe(
        false,
      );
      expect(canRoleAccessDashboardPath(['MAJOR_HEAD'], '/dashboard/achievements/declare')).toBe(
        false,
      );
      expect(canRoleAccessDashboardPath(['SCHOOL_LEADERSHIP'], '/dashboard/achievements')).toBe(
        false,
      );
    });

    it('allows students to access student routes but not staff routes', () => {
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard')).toBe(true);
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/calendar')).toBe(true);
      expect(canAccessDashboardPath(['STUDENT'], '/dashboard/calendar')).toBe(true);
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/my-class')).toBe(true);
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/achievements')).toBe(true);
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/cycles')).toBe(true);

      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/programs')).toBe(false);
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/users')).toBe(false);
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/scoring')).toBe(false);
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/admission-cycles')).toBe(false);
    });

    it('fails closed for unregistered routes', () => {
      expect(canRoleAccessDashboardPath(['FACULTY_ADMINISTRATOR'], '/dashboard/unknown')).toBe(
        false,
      );
      expect(canRoleAccessDashboardPath(['STUDENT'], '/dashboard/unknown')).toBe(false);
      expect(canRoleAccessDashboardPath([], '/dashboard/programs')).toBe(false);
    });
  });
});
