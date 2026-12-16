import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { AcademicUnitsController } from '../../../src/academic-units/academic-units.controller';
import { ReviewerApplicationsController } from '../../../src/achievements/reviewer-applications.controller';
import { AiAssistantController } from '../../../src/ai-assistant/ai-assistant.controller';
import type { AuthUser, RoleCode } from '../../../src/auth/auth.types';
import { AuthorizationEngineService } from '../../../src/auth/authorization-engine.service';
import { PermissionsGuard } from '../../../src/auth/guards/permissions.guard';
import { RolesGuard } from '../../../src/auth/guards/roles.guard';
import { ProgramCyclesController } from '../../../src/cycles/program-cycles.controller';
import { ProgramClassesController } from '../../../src/program-classes/program-classes.controller';
import { ProgramsController } from '../../../src/programs/programs.controller';
import { RolesController } from '../../../src/roles/roles.controller';
import { CriterionTemplateController } from '../../../src/scoring/criterion-template.controller';
import { ScoringController } from '../../../src/scoring/scoring.controller';
import { SystemConfigController } from '../../../src/system-config/system-config.controller';
import { TemplateLibraryController } from '../../../src/template-library/template-library.controller';
import { UsersController } from '../../../src/users/users.controller';
import { LIVE_ROLE_MATRIX, makeLiveUser } from './rbac-live-matrix.fixtures';

function createGuardHarness() {
  const reflector = new Reflector();
  const roleModel = {
    find: jest.fn((query: { code?: { $in?: RoleCode[] } }) => ({
      lean: jest.fn(() => ({
        exec: jest.fn().mockResolvedValue(
          (query?.code?.$in ?? []).map((code) => ({
            code,
            permissionsConfigured: true,
            scopeType: LIVE_ROLE_MATRIX[code]?.scopeType ?? 'ALL',
            permissions: LIVE_ROLE_MATRIX[code]?.permissions ?? [],
          })),
        ),
      })),
    })),
  };
  const programDoc = { _id: 'prog-se-1', code: 'FIT_SE_K21', facultyCode: 'FIT', majorCode: 'SE' };
  const programModel = {
    findById: jest.fn((id: string) => ({
      lean: jest.fn(() => ({
        exec: jest.fn().mockResolvedValue(id === programDoc._id ? programDoc : null),
      })),
    })),
    findOne: jest.fn(() => ({
      lean: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(programDoc) })),
    })),
    find: jest.fn(() => ({
      select: jest.fn(() => ({
        lean: jest.fn(() => ({ exec: jest.fn().mockResolvedValue([programDoc]) })),
      })),
    })),
  };
  const facultyModel = {
    findOne: jest.fn((query: Record<string, unknown>) => ({
      lean: jest.fn(() => ({
        exec: jest.fn().mockResolvedValue(
          query['majors.code'] === 'SE'
            ? {
                code: 'FIT',
                name: 'CNTT',
                majors: [{ _id: 'maj-se', code: 'SE', name: 'KTPM', isActive: true }],
              }
            : null,
        ),
      })),
    })),
  };

  const authEngine = new AuthorizationEngineService(
    roleModel as never,
    programModel as never,
    facultyModel as never,
  );
  const rolesGuard = new RolesGuard(reflector);
  const permissionsGuard = new PermissionsGuard(reflector, authEngine);

  async function canInvoke(
    controllerClass: new (...args: any[]) => any,
    methodName: string,
    user: AuthUser,
    reqOverrides: {
      params?: Record<string, string>;
      query?: Record<string, string>;
      url?: string;
    } = {},
  ): Promise<boolean> {
    const handler = controllerClass.prototype[methodName];
    const request = {
      body: {},
      originalUrl: reqOverrides.url ?? '/api/test',
      params: reqOverrides.params ?? {},
      query: reqOverrides.query ?? {},
      url: reqOverrides.url ?? '/api/test',
      user,
    };
    const ctx = {
      getClass: () => controllerClass,
      getHandler: () => handler,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;

    try {
      const roleOk = rolesGuard.canActivate(ctx);
      if (!roleOk) {
        return false;
      }
      return await permissionsGuard.canActivate(ctx);
    } catch (error) {
      if (error instanceof ForbiddenException) {
        return false;
      }
      throw error;
    }
  }

  return { canInvoke };
}

describe('All-Roles Live RBAC Matrix Verification (Guards)', () => {
  const { canInvoke } = createGuardHarness();
  const allRoles = Object.keys(LIVE_ROLE_MATRIX) as RoleCode[];

  const endpointCases: Array<{
    name: string;
    controller: new (...args: any[]) => any;
    method: string;
    req?: { params?: Record<string, string>; query?: Record<string, string>; url?: string };
    allowed: RoleCode[];
  }> = [
    {
      name: 'GET /users/creation-options (coordinators page)',
      controller: UsersController,
      method: 'getCreationOptions',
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
      name: 'GET /users/search-share (rule-set sharing)',
      controller: UsersController,
      method: 'searchShareUsers',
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
      name: 'GET /users (user management)',
      controller: UsersController,
      method: 'listUsers',
      allowed: ['SYSTEM_ADMINISTRATOR'],
    },
    {
      name: 'GET /scoring/criterion-templates (all CRITERIA_READ roles)',
      controller: CriterionTemplateController,
      method: 'list',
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
      name: 'GET /academic-units/lecturers (majors page)',
      controller: AcademicUnitsController,
      method: 'getLecturers',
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
      name: 'POST /academic-units/faculties (FACULTY_CREATE)',
      controller: AcademicUnitsController,
      method: 'createFaculty',
      allowed: ['SYSTEM_ADMINISTRATOR', 'FACULTY_LEADERSHIP_REPRESENTATIVE'],
    },
    {
      name: 'POST /academic-units/majors (MAJOR_CREATE)',
      controller: AcademicUnitsController,
      method: 'createMajor',
      allowed: ['SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD'],
    },
    {
      name: 'PUT /academic-units/majors/:majorCode/students/:studentCode (STUDENT_UPDATE)',
      controller: AcademicUnitsController,
      method: 'updateStudent',
      req: { params: { majorCode: 'SE', studentCode: '22666191' } },
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'FACULTY_ADMINISTRATOR',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
      ],
    },
    {
      name: 'POST /academic-units/majors/:majorCode/students (STUDENT_CREATE)',
      controller: AcademicUnitsController,
      method: 'createStudent',
      req: { params: { majorCode: 'SE' } },
      allowed: ['SYSTEM_ADMINISTRATOR', 'KSTN_PROGRAM_COORDINATOR', 'MAJOR_HEAD'],
    },
    {
      name: 'GET /program-cycles/proposals (PROPOSAL_READ | PROPOSAL_APPROVE)',
      controller: ProgramCyclesController,
      method: 'listProposals',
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
      name: 'PUT /reviewer/applications/:id/criteria/:criterionCode/score (PROGRAM_CYCLE_APPROVE)',
      controller: ReviewerApplicationsController,
      method: 'updateCriterionScore',
      allowed: [
        'SYSTEM_ADMINISTRATOR',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'SCHOOL_LEADERSHIP',
      ],
    },
    {
      name: 'GET /roles (ROLE_READ)',
      controller: RolesController,
      method: 'listRoles',
      allowed: ['SYSTEM_ADMINISTRATOR', 'FACULTY_ADMINISTRATOR'],
    },
    {
      name: 'PUT /roles/:code/permissions (ROLE_UPDATE)',
      controller: RolesController,
      method: 'updateRolePermissions',
      allowed: ['SYSTEM_ADMINISTRATOR'],
    },
    {
      name: 'GET /programs/:programId/classes (PROGRAM_READ)',
      controller: ProgramClassesController,
      method: 'listClasses',
      req: { params: { programId: 'prog-se-1' }, url: '/api/programs/prog-se-1/classes' },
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
      name: 'PATCH /programs/:programId/classes/:classId (PROGRAM_UPDATE)',
      controller: ProgramClassesController,
      method: 'updateClass',
      req: {
        params: { programId: 'prog-se-1', classId: 'cls-1' },
        url: '/api/programs/prog-se-1/classes/cls-1',
      },
      allowed: ['SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD'],
    },
    {
      name: 'PATCH /programs/:id/talented-engineer-year/increment',
      controller: ProgramsController,
      method: 'incrementTalentedEngineerYear',
      req: {
        params: { id: 'prog-se-1' },
        url: '/api/programs/prog-se-1/talented-engineer-year/increment',
      },
      allowed: ['SYSTEM_ADMINISTRATOR', 'KSTN_PROGRAM_COORDINATOR', 'MAJOR_HEAD'],
    },
    {
      name: 'GET /scoring/rule-sets (CRITERIA_READ)',
      controller: ScoringController,
      method: 'listRuleSets',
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
      name: 'POST /template-library (CRITERIA_CREATE)',
      controller: TemplateLibraryController,
      method: 'create',
      allowed: ['SYSTEM_ADMINISTRATOR', 'KSTN_PROGRAM_COORDINATOR', 'MAJOR_HEAD'],
    },
  ];

  for (const testCase of endpointCases) {
    it(`enforces live RBAC matrix for ${testCase.name}`, async () => {
      const allowedSet = new Set<RoleCode>(testCase.allowed);
      for (const role of allRoles) {
        const result = await canInvoke(
          testCase.controller,
          testCase.method,
          makeLiveUser(role),
          testCase.req,
        );
        expect({ endpoint: testCase.name, role, result }).toEqual({
          endpoint: testCase.name,
          role,
          result: allowedSet.has(role),
        });
      }
    });
  }

  it('allows read-only SYSTEM_CONFIG_READ on GET /system-config/admin and GET /ai-assistant/admin/analytics', async () => {
    const userWithGrant = makeLiveUser('FACULTY_ADMINISTRATOR', {
      permissionGrants: ['SYSTEM_CONFIG_READ'],
      permissions: ['SYSTEM_CONFIG_READ'],
    });
    await expect(canInvoke(SystemConfigController, 'getAdminConfig', userWithGrant)).resolves.toBe(
      true,
    );
    await expect(canInvoke(AiAssistantController, 'adminAnalytics', userWithGrant)).resolves.toBe(
      true,
    );
    await expect(canInvoke(SystemConfigController, 'updateConfig', userWithGrant)).resolves.toBe(
      false,
    );
  });
});
