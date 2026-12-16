import { AchievementsService } from '../../../src/achievements/achievements.service';
import { StudentAchievementService } from '../../../src/achievements/services/student-achievement.service';
import type { AuthUser } from '../../../src/auth/auth.types';
import { AuthorizationEngineService } from '../../../src/auth/authorization-engine.service';

describe('Stage 3 — MongoDB Query & Index Benchmark', () => {
  describe('AuthorizationEngineService: evaluate() query count', () => {
    it('measures DB queries during permission evaluation', async () => {
      let roleFindCalls = 0;

      const mockRoleModel = {
        find: jest.fn().mockImplementation(() => {
          roleFindCalls++;
          return {
            lean: () => ({
              exec: () =>
                Promise.resolve([
                  {
                    code: 'MAJOR_HEAD',
                    scopeType: 'MAJOR',
                    permissions: [{ permissionCode: 'PROGRAM_VIEW', scope: 'MAJOR' }],
                    permissionsConfigured: true,
                  },
                ]),
            }),
            select: () => ({
              lean: () => ({
                exec: () =>
                  Promise.resolve([
                    {
                      code: 'MAJOR_HEAD',
                      scopeType: 'MAJOR',
                      permissions: [{ permissionCode: 'PROGRAM_VIEW', scope: 'MAJOR' }],
                    },
                  ]),
              }),
            }),
          };
        }),
      };

      const mockProgramModel = {
        findById: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () =>
              Promise.resolve({
                code: 'SE_K18',
                majorCode: 'SE',
                facultyCode: 'FIT',
              }),
          }),
        }),
        findOne: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () =>
              Promise.resolve({
                code: 'SE_K18',
                majorCode: 'SE',
                facultyCode: 'FIT',
              }),
          }),
        }),
      };

      const mockFacultyModel = {
        find: jest.fn().mockReturnValue({
          sort: () => ({
            lean: () => ({
              exec: () => Promise.resolve([]),
            }),
          }),
        }),
        findOne: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () => Promise.resolve(null),
          }),
        }),
      };

      const authService = new AuthorizationEngineService(
        mockRoleModel as any,
        mockProgramModel as any,
        mockFacultyModel as any,
      );

      const user: AuthUser = {
        id: 'user-1',
        name: 'Major Head',
        email: 'head@iuh.edu.vn',
        institutionalCode: 'MH001',
        roleCodes: ['MAJOR_HEAD'],
        facultyCodes: ['FIT'],
        majorCodes: ['SE'],
        programIds: ['SE_K18'],
        createdAt: new Date().toISOString(),
      };

      const iterations = 50;
      for (let i = 0; i < iterations; i++) {
        await authService.evaluate({
          user,
          permissionCode: 'PROGRAM_VIEW',
          resource: 'PROGRAM',
          action: 'VIEW',
          context: { programId: 'SE_K18' },
        });
      }

      const roleQueriesPerEval = roleFindCalls / iterations;
      expect(roleQueriesPerEval).toBe(1);
    });
  });

  describe('AchievementsService: calculateCriterionScores query reduction', () => {
    it('eliminates 2 queries when caller passes preloaded criteria, policy, and app', async () => {
      let ruleSetQueries = 0;
      let appQueries = 0;

      const mockRuleSetVersionModel = {
        findById: jest.fn().mockImplementation(() => {
          ruleSetQueries++;
          return {
            lean: () => ({
              exec: () =>
                Promise.resolve({
                  scoringPolicy: 'SUBMITTED_ONLY',
                  criteria: [
                    {
                      code: 'CRIT_1',
                      maxScore: 10,
                      weight: 1,
                      scoring: { groups: [] },
                    },
                  ],
                }),
            }),
          };
        }),
      };

      const mockApplicationModel = {
        findById: jest.fn().mockImplementation(() => {
          appQueries++;
          return {
            select: () => ({
              lean: () => ({
                exec: () =>
                  Promise.resolve({
                    attachedAchievements: [],
                  }),
              }),
            }),
          };
        }),
      };

      const mockConfigService = {
        get: jest.fn().mockReturnValue(null),
      };

      const service = new AchievementsService(
        {} as any, // 0: connection
        {} as any, // 1: achievementTypeModel
        {} as any, // 2: studentAchievementModel
        {} as any, // 3: fileModel
        mockApplicationModel as any, // 4: applicationModel
        {} as any, // 5: applicationSubmissionModel
        {} as any, // 6: applicationTransitionModel
        {} as any, // 7: evaluationCycleModel
        {} as any, // 8: programModel
        {} as any, // 9: ruleSetModel
        mockRuleSetVersionModel as any, // 10: ruleSetVersionModel
        {} as any, // 11: attributesValidator
        {} as any, // 12: editPolicy
        {} as any, // 13: minioStorageService
        mockConfigService as any, // 14: configService
        {} as any, // 15: authUserModel
        {} as any, // 16: facultyModel
        {} as any, // 17: auditModel
        {} as any, // 18: programEnrollmentModel
        {} as any, // 19: notificationsService
        {} as any, // 20: enrollmentsService
      );

      await (service as any).calculateCriterionScores('app-1', 'ver-1', 'PREVIEW');
      expect(ruleSetQueries).toBe(1);
      expect(appQueries).toBe(1);

      const preloadedApp = {
        attachedAchievements: [],
      };
      const preloadedCriteria = [
        { code: 'CRIT_1', maxScore: 10, weight: 1, scoring: { groups: [] } },
      ];
      await (service as any).calculateCriterionScores('app-1', 'ver-1', 'PREVIEW', {
        app: preloadedApp,
        criteria: preloadedCriteria,
        policy: 'SUBMITTED_ONLY',
      });

      expect(ruleSetQueries).toBe(1);
      expect(appQueries).toBe(1);
    });
  });

  describe('AchievementsService: hydrateAchievements single embedded query', () => {
    it('executes only 1 applicationModel query against embedded attachedAchievements', async () => {
      let appQueries = 0;
      const mockApplicationModel = {
        find: jest.fn().mockImplementation(() => {
          appQueries++;
          return {
            select: () => ({
              lean: () => ({
                exec: () => Promise.resolve([]),
              }),
            }),
          };
        }),
      };
      const mockAchTypeModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () => Promise.resolve([{ _id: 'type-1', code: 'T1', name: 'Type 1' }]),
          }),
        }),
      };
      const mockFileModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () => Promise.resolve([]),
          }),
        }),
      };

      const service = new StudentAchievementService(
        {} as any, // studentAchievementModel
        mockApplicationModel as any, // applicationModel
        mockFileModel as any, // fileModel
        mockAchTypeModel as any, // achievementTypeModel
        {
          mapType: (type: any) => ({
            id: String(type._id),
            code: type.code,
            name: type.name,
          }),
        } as any, // achievementTypes
      );

      const achievements = [
        {
          _id: 'ach-1',
          achievementTypeId: 'type-1',
          title: 'Achievement 1',
          issuer: 'IUH',
          issuedDate: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      await (service as any).hydrateAchievements(achievements);
      expect(appQueries).toBe(1);
    });
  });

  describe('AchievementsService: listApplicationsForReviewer query batching', () => {
    it('batches program enrollment queries across multiple programs into a single query', async () => {
      let cycleFindQueries = 0;
      let enrollmentFindQueries = 0;

      const mockEvaluationCycleModel = {
        find: jest.fn().mockImplementation(() => {
          cycleFindQueries++;
          return {
            lean: () => ({
              exec: () =>
                Promise.resolve([
                  { _id: 'cycle-1', programId: 'prog-1' },
                  { _id: 'cycle-2', programId: 'prog-2' },
                ]),
            }),
            select: () => ({
              lean: () => ({
                exec: () =>
                  Promise.resolve([
                    { _id: 'cycle-1', programId: 'prog-1' },
                    { _id: 'cycle-2', programId: 'prog-2' },
                  ]),
              }),
            }),
          };
        }),
      };

      const mockProgramEnrollmentModel = {
        find: jest.fn().mockImplementation(() => {
          enrollmentFindQueries++;
          return {
            select: () => ({
              lean: () => ({
                exec: () => Promise.resolve([]),
              }),
            }),
          };
        }),
      };

      const mockApplicationModel = {
        find: jest.fn().mockReturnValue({
          sort: () => ({
            lean: () => ({
              exec: () =>
                Promise.resolve([
                  {
                    _id: 'app-1',
                    studentId: 'stud-1',
                    evaluationCycleId: 'cycle-1',
                    status: 'SUBMITTED',
                    attachedAchievements: [],
                    totalScore: { toString: () => '0' },
                    scoreBreakdown: [],
                  },
                  {
                    _id: 'app-2',
                    studentId: 'stud-2',
                    evaluationCycleId: 'cycle-2',
                    status: 'SUBMITTED',
                    attachedAchievements: [],
                    totalScore: { toString: () => '0' },
                    scoreBreakdown: [],
                  },
                ]),
            }),
          }),
        }),
        countDocuments: jest.fn().mockReturnValue({ exec: () => Promise.resolve(2) }),
      };

      const mockAuthUserModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([]) }),
        }),
      };

      const mockProgramModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([]) }),
        }),
        findById: jest.fn().mockReturnValue({
          exec: () => Promise.resolve({ _id: 'prog-1' }),
        }),
      };

      const mockConfigService = {
        get: jest.fn().mockReturnValue(null),
      };

      const service = new AchievementsService(
        {} as any, // 0: connection
        {} as any, // 1: achievementTypeModel
        {} as any, // 2: studentAchievementModel
        {} as any, // 3: fileModel
        mockApplicationModel as any, // 4: applicationModel
        {} as any, // 5: applicationSubmissionModel
        {} as any, // 6: applicationTransitionModel
        mockEvaluationCycleModel as any, // 7: evaluationCycleModel
        mockProgramModel as any, // 8: programModel
        {} as any, // 9: ruleSetModel
        {} as any, // 10: ruleSetVersionModel
        {} as any, // 11: attributesValidator
        {} as any, // 12: editPolicy
        {} as any, // 13: minioStorageService
        mockConfigService as any, // 14: configService
        mockAuthUserModel as any, // 15: authUserModel
        {} as any, // 16: facultyModel
        {} as any, // 17: auditModel
        mockProgramEnrollmentModel as any, // 18: programEnrollmentModel
        {} as any, // 19: notificationsService
        {} as any, // 20: enrollmentsService
      );

      const reviewerUser: AuthUser = {
        id: 'rev-1',
        name: 'Reviewer',
        email: 'rev@iuh.edu.vn',
        institutionalCode: 'REV01',
        roleCodes: ['SYSTEM_ADMINISTRATOR'],
        facultyCodes: [],
        majorCodes: [],
        programIds: [],
        createdAt: new Date().toISOString(),
      };

      await service.listApplicationsForReviewer(reviewerUser, { cycleId: 'cycle-1' });

      expect(cycleFindQueries).toBe(1);
      expect(enrollmentFindQueries).toBe(1);
    });
  });
});
