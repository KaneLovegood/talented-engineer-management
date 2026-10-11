import type { AuthUser } from '../auth/auth.types';
import { AuthorizationEngineService } from '../auth/authorization-engine.service';
import { AchievementsService } from './achievements.service';

describe('Stage 3 — MongoDB Query & Index Benchmark', () => {
  describe('AuthorizationEngineService: evaluate() query count', () => {
    it('measures DB queries during permission evaluation', async () => {
      let roleFindCalls = 0;
      let roleAssignmentCalls = 0;

      const mockRoleAssignmentModel = {
        find: jest.fn().mockImplementation(() => {
          roleAssignmentCalls++;
          return {
            lean: () => ({
              exec: () => Promise.resolve([]),
            }),
          };
        }),
      };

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
                    permissionsMigratedAt: new Date(),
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

      const authService = new AuthorizationEngineService(
        {} as any,
        mockRoleAssignmentModel as any,
        {} as any,
        mockRoleModel as any,
        mockProgramModel as any,
        {} as any,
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
      const startTime = performance.now();

      for (let i = 0; i < iterations; i++) {
        await authService.evaluate({
          user,
          permissionCode: 'PROGRAM_VIEW',
          resource: 'PROGRAM',
          action: 'VIEW',
          context: { programId: 'SE_K18' },
        });
      }

      const durationMs = performance.now() - startTime;
      const avgLatencyMs = durationMs / iterations;
      const roleQueriesPerEval = roleFindCalls / iterations;

      // Report baseline measurements
      // In baseline: roleModel.find was called twice per evaluation (once in resolveBasePermissions, once in resolveUserScopes)
      // With optimization: roleModel.find will be called once per evaluation.
      expect(roleAssignmentCalls).toBe(iterations);
      // Optimized: roleDocs loaded in resolveBasePermissions are reused in resolveUserScopes!
      expect(roleQueriesPerEval).toBe(1);
    });
  });

  describe('AchievementsService: calculateCriterionScores query reduction', () => {
    it('eliminates 3 queries when caller passes preloaded criteria, policy, and app', async () => {
      let ruleSetQueries = 0;
      let criteriaQueries = 0;
      let appQueries = 0;

      const mockRuleSetVersionModel = {
        findById: jest.fn().mockImplementation(() => {
          ruleSetQueries++;
          return {
            lean: () => ({
              exec: () => Promise.resolve({ scoringPolicy: 'SUBMITTED_ONLY' }),
            }),
          };
        }),
      };

      const mockCriterionModel = {
        find: jest.fn().mockImplementation(() => {
          criteriaQueries++;
          return {
            lean: () => ({
              exec: () =>
                Promise.resolve([
                  {
                    code: 'CRIT_1',
                    maxScore: 10,
                    weight: 1,
                    scoring: { groups: [] },
                  },
                ]),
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
                    attachedAchievementsMigratedAt: new Date(),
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
        {} as any, // 4: achievementFileModel
        {} as any, // 5: achievementHistoryModel
        mockApplicationModel as any, // 6: applicationModel
        {} as any, // 7: applicationAchievementModel
        {} as any, // 8: applicationSubmissionModel
        {} as any, // 9: studentSubmissionLockModel
        {} as any, // 10: applicationTransitionModel
        {} as any, // 11: evaluationCycleModel
        {} as any, // 12: programModel
        mockCriterionModel as any, // 13: criterionModel
        {} as any, // 14: ruleSetModel
        mockRuleSetVersionModel as any, // 15: ruleSetVersionModel
        {} as any, // 16: attributesValidator
        {} as any, // 17: editPolicy
        {} as any, // 18: minioStorageService
        mockConfigService as any, // 19: configService
        {} as any, // 20: authUserModel
        {} as any, // 21: facultyModel
        {} as any, // 22: majorModel
        {} as any, // 23: auditModel
        {} as any, // 24: programEnrollmentModel
        {} as any, // 25: notificationsService
        {} as any, // 26: enrollmentsService
        {} as any, // 27: studentModel
      );

      // 1. Without preloaded options (Baseline): 3 queries
      await (service as any).calculateCriterionScores('app-1', 'ver-1', 'PREVIEW');
      expect(ruleSetQueries).toBe(1);
      expect(criteriaQueries).toBe(1);
      expect(appQueries).toBe(1);

      // 2. With preloaded options (Optimized): 0 queries!
      const preloadedApp = {
        attachedAchievementsMigratedAt: new Date(),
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

      // Query counts must remain at 1 (zero new queries executed)
      expect(ruleSetQueries).toBe(1);
      expect(criteriaQueries).toBe(1);
      expect(appQueries).toBe(1);
    });
  });

  describe('AchievementsService: hydrateAchievements empty link query elimination', () => {
    it('avoids second applicationModel query when applicationLinks is empty', async () => {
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
      const mockAppAchModel = {
        find: jest.fn().mockReturnValue({
          select: () => ({
            lean: () => ({
              exec: () => Promise.resolve([]), // No legacy links!
            }),
          }),
        }),
      };
      const mockAchTypeModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () => Promise.resolve([{ _id: 'type-1', code: 'T1', name: 'Type 1' }]),
          }),
        }),
      };
      const mockAchFileModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () => Promise.resolve([]),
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

      const mockConfigService = {
        get: jest.fn().mockReturnValue(null),
      };

      const service = new AchievementsService(
        {} as any, // 0: connection
        mockAchTypeModel as any, // 1: achievementTypeModel
        {} as any, // 2: studentAchievementModel
        mockFileModel as any, // 3: fileModel
        mockAchFileModel as any, // 4: achievementFileModel
        {} as any, // 5: achievementHistoryModel
        mockApplicationModel as any, // 6: applicationModel
        mockAppAchModel as any, // 7: applicationAchievementModel
        {} as any, // 8: applicationSubmissionModel
        {} as any, // 9: studentSubmissionLockModel
        {} as any, // 10: applicationTransitionModel
        {} as any, // 11: evaluationCycleModel
        {} as any, // 12: programModel
        {} as any, // 13: criterionModel
        {} as any, // 14: ruleSetModel
        {} as any, // 15: ruleSetVersionModel
        {} as any, // 16: attributesValidator
        {} as any, // 17: editPolicy
        {} as any, // 18: minioStorageService
        mockConfigService as any, // 19: configService
        {} as any, // 20: authUserModel
        {} as any, // 21: facultyModel
        {} as any, // 22: majorModel
        {} as any, // 23: auditModel
        {} as any, // 24: programEnrollmentModel
        {} as any, // 25: notificationsService
        {} as any, // 26: enrollmentsService
        {} as any, // 27: studentModel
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

      // Only the first query (looking up attachedAchievements.sourceAchievementId) is run.
      // The second query looking up candidateAppIds was skipped because candidateAppIds was empty!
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
                    attachedAchievementsMigratedAt: new Date(),
                    attachedAchievements: [],
                    totalScore: { toString: () => '0' },
                    scoreBreakdown: [],
                  },
                  {
                    _id: 'app-2',
                    studentId: 'stud-2',
                    evaluationCycleId: 'cycle-2',
                    status: 'SUBMITTED',
                    attachedAchievementsMigratedAt: new Date(),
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
        {} as any, // 4: achievementFileModel
        {} as any, // 5: achievementHistoryModel
        mockApplicationModel as any, // 6: applicationModel
        {} as any, // 7: applicationAchievementModel
        {} as any, // 8: applicationSubmissionModel
        {} as any, // 9: studentSubmissionLockModel
        {} as any, // 10: applicationTransitionModel
        mockEvaluationCycleModel as any, // 11: evaluationCycleModel
        mockProgramModel as any, // 12: programModel
        {} as any, // 13: criterionModel
        {} as any, // 14: ruleSetModel
        {} as any, // 15: ruleSetVersionModel
        {} as any, // 16: attributesValidator
        {} as any, // 17: editPolicy
        {} as any, // 18: minioStorageService
        mockConfigService as any, // 19: configService
        mockAuthUserModel as any, // 20: authUserModel
        {} as any, // 21: facultyModel
        {} as any, // 22: majorModel
        {} as any, // 23: auditModel
        mockProgramEnrollmentModel as any, // 24: programEnrollmentModel
        {} as any, // 25: notificationsService
        {} as any, // 26: enrollmentsService
        {} as any, // 27: studentModel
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

      // 1. evaluationCycleModel.find was called ONCE during pre-warm and reused from cyclesCache!
      expect(cycleFindQueries).toBe(1);

      // 2. programEnrollmentModel.find was called ONCE with batched $or condition for both prog-1 and prog-2!
      expect(enrollmentFindQueries).toBe(1);
    });
  });
});
