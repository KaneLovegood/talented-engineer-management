import { describe, expect, it } from 'vitest';

import { canAccessDashboardPath } from '@/features/auth/authorization';
import type { SystemRoleCode } from '@/features/auth/types/auth.types';
import { evaluateUserDepartmentScope } from '@/features/departments/lib/department-scope';
import { buildTemplateScopes } from '@/features/template-library/components/template-builder.types';

const LIVE_ROLE_PERMISSIONS: Record<SystemRoleCode, readonly string[]> = {
  ACADEMIC_AFFAIRS_REPRESENTATIVE: [
    'COORDINATOR_READ',
    'CRITERIA_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_READ',
    'PROPOSAL_APPROVE',
    'PROPOSAL_READ',
    'STUDENT_READ',
  ],
  FACULTY_ADMINISTRATOR: [
    'COORDINATOR_READ',
    'FACULTY_READ',
    'MAJOR_READ',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_READ',
    'ROLE_READ',
    'STUDENT_READ',
    'STUDENT_UPDATE',
  ],
  FACULTY_LEADERSHIP_REPRESENTATIVE: [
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
  ],
  KSTN_PROGRAM_COORDINATOR: [
    'ACHIEVEMENT_READ',
    'CRITERIA_CREATE',
    'CRITERIA_DELETE',
    'CRITERIA_READ',
    'CRITERIA_UPDATE',
    'FACULTY_READ',
    'MAJOR_READ',
    'PROGRAM_CYCLE_APPROVE',
    'PROGRAM_CYCLE_READ',
    'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
    'PROGRAM_READ',
    'PROPOSAL_CREATE',
    'PROPOSAL_READ',
    'STUDENT_CREATE',
    'STUDENT_DELETE',
    'STUDENT_READ',
    'STUDENT_UPDATE',
  ],
  MAJOR_HEAD: [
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
  ],
  SCHOOL_LEADERSHIP: [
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
  ],
  STUDENT: ['ACHIEVEMENT_CREATE', 'ACHIEVEMENT_DELETE', 'ACHIEVEMENT_READ', 'ACHIEVEMENT_UPDATE'],
  SYSTEM_ADMINISTRATOR: [],
};

const ALL_ROLES = Object.keys(LIVE_ROLE_PERMISSIONS) as SystemRoleCode[];

describe('Frontend All-Roles Live RBAC Matrix', () => {
  const routeExpectations: Array<{ path: string; allowed: SystemRoleCode[] }> = [
    {
      path: '/dashboard/users',
      allowed: ['SYSTEM_ADMINISTRATOR'],
    },
    {
      path: '/dashboard/permissions',
      allowed: ['SYSTEM_ADMINISTRATOR', 'FACULTY_ADMINISTRATOR'],
    },
    {
      path: '/dashboard/departments/faculties',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'FACULTY_ADMINISTRATOR',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      path: '/dashboard/departments/majors',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'FACULTY_ADMINISTRATOR',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      path: '/dashboard/departments/students',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'FACULTY_ADMINISTRATOR',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      path: '/dashboard/coordinators',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'FACULTY_ADMINISTRATOR',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      path: '/dashboard/programs/new',
      allowed: ['SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD'],
    },
    {
      path: '/dashboard/admission-cycles/new',
      allowed: ['SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD'],
    },
    {
      path: '/dashboard/scoring',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      path: '/dashboard/templates',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      path: '/dashboard/final-results',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      path: '/dashboard/my-class',
      allowed: ['STUDENT', 'SYSTEM_ADMINISTRATOR'],
    },
    {
      path: '/dashboard/system-config',
      allowed: ['SYSTEM_ADMINISTRATOR'],
    },
  ];

  for (const { path, allowed } of routeExpectations) {
    it(`matches live RBAC matrix for route ${path}`, () => {
      const allowedSet = new Set(allowed);
      for (const role of ALL_ROLES) {
        const result = canAccessDashboardPath([role], path, LIVE_ROLE_PERMISSIONS[role]);
        expect({ path, role, result }).toEqual({
          path,
          role,
          result: allowedSet.has(role),
        });
      }
    });
  }

  it('derives granular faculty, major, and student CRUD capabilities directly from RBAC matrix', () => {
    const flr = evaluateUserDepartmentScope(
      {
        facultyCodes: ['FIT'],
        permissions: [...LIVE_ROLE_PERMISSIONS.FACULTY_LEADERSHIP_REPRESENTATIVE],
        roleCodes: ['FACULTY_LEADERSHIP_REPRESENTATIVE'],
      },
      false,
    );
    expect(flr).toMatchObject({
      canCreateFaculties: true,
      canUpdateFaculties: true,
      canDeleteFaculties: true,
      canManageFaculties: true,
      canManageMajors: false,
      canManageStudents: false,
    });

    const majorHead = evaluateUserDepartmentScope(
      {
        facultyCodes: ['FIT'],
        majorCodes: ['SE'],
        permissions: [...LIVE_ROLE_PERMISSIONS.MAJOR_HEAD],
        roleCodes: ['MAJOR_HEAD'],
      },
      false,
    );
    expect(majorHead).toMatchObject({
      canManageFaculties: false,
      canCreateMajors: true,
      canUpdateMajors: true,
      canDeleteMajors: true,
      canManageMajors: true,
      canCreateStudents: true,
      canUpdateStudents: true,
      canDeleteStudents: true,
    });

    const facultyAdmin = evaluateUserDepartmentScope(
      {
        facultyCodes: ['FIT'],
        permissions: [...LIVE_ROLE_PERMISSIONS.FACULTY_ADMINISTRATOR],
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      },
      false,
    );
    expect(facultyAdmin).toMatchObject({
      canManageFaculties: false,
      canManageMajors: false,
      canCreateStudents: false,
      canUpdateStudents: true,
      canDeleteStudents: false,
      canManageStudents: true,
    });
  });

  it('exposes SECTOR template scope to KSTN_PROGRAM_COORDINATOR in their assigned major', () => {
    const scopes = buildTemplateScopes({
      isSystemAdmin: false,
      roles: ['KSTN_PROGRAM_COORDINATOR'],
      isMajorOnly: true,
      isFacultyOnly: false,
      faculties: [{ code: 'FIT', name: 'Khoa CNTT' }],
      majors: [
        { code: 'SE', name: 'Kỹ thuật Phần mềm', facultyCode: 'FIT' },
        { code: 'CS', name: 'Khoa học Máy tính', facultyCode: 'FIT' },
      ],
      userFacultyCodes: ['FIT'],
      userMajorCodes: ['SE'],
    });
    expect(scopes).toHaveLength(1);
    expect(scopes[0]).toMatchObject({ publicationScope: 'SECTOR', majorCode: 'SE' });
  });
});
