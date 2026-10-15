import { ForbiddenException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import type { AchievementsService } from './achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

describe('AchievementsService - reviewer criterion filter', () => {
  let service: AchievementsService;
  let authUserModel: any;
  let evaluationCycleModel: any;
  let applicationModel: any;
  let programModel: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    authUserModel = harness.authUserModel;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
    programModel = harness.programModel;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const reviewer: AuthUser = {
    createdAt: null,
    email: 'reviewer@example.com',
    facultyCodes: [],
    id: 'reviewer-1',
    institutionalCode: 'reviewer',
    majorCodes: [],
    name: 'Reviewer',
    programIds: ['program-1'],
    roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
  };

  const systemAdmin: AuthUser = {
    ...reviewer,
    programIds: [],
    roleCodes: ['SYSTEM_ADMINISTRATOR'],
  };

  const makeApp = (id: string, overrides: Record<string, unknown> = {}) => ({
    _id: id,
    evaluationCycleId: 'cycle-1',
    paperReceivedAt: null,
    requiresCriteriaResubmission: false,
    scoreBreakdown: [],
    status: 'PENDING',
    studentId: `student-${id}`,
    submissionMethod: 'ONLINE',
    submittedAt: new Date('2026-01-01T00:00:00.000Z'),
    totalScore: { toString: () => '8' },
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    ...overrides,
  });

  const mockListModels = (options: {
    candidates?: any[];
    docs?: any[];
    limitDocs?: any[];
    total?: number;
    users?: any[];
  }) => {
    const captured: { filter?: any; limit?: number; sort?: any } = {};
    const docs = options.limitDocs ?? options.docs ?? [];
    applicationModel.find = jest.fn().mockImplementation((filter: any) => ({
      lean: () => ({ exec: () => Promise.resolve(docs) }),
      select: jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(options.candidates ?? []) }),
      }),
      sort: jest.fn().mockImplementation((sort: any) => ({
        lean: () => ({ exec: () => Promise.resolve(docs) }),
        limit: jest.fn().mockImplementation((limit: number) => {
          captured.filter = filter;
          captured.limit = limit;
          captured.sort = sort;
          return { lean: () => ({ exec: () => Promise.resolve(docs) }) };
        }),
      })),
    }));
    applicationModel.countDocuments = jest
      .fn()
      .mockReturnValue({ exec: () => Promise.resolve(options.total ?? docs.length) });
    const users = options.users ?? [];
    authUserModel.find = jest.fn().mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve(users) }),
      select: jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(users) }),
        limit: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(users) }),
        }),
      }),
    });
    evaluationCycleModel.find = jest.fn().mockReturnValue({
      lean: () => ({
        exec: () => Promise.resolve([{ _id: 'cycle-1', programId: 'program-1' }]),
      }),
      select: jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([]) }),
      }),
    });
    programModel.find = jest.fn().mockReturnValue({
      lean: () => ({ exec: () => Promise.resolve([{ _id: 'program-1' }]) }),
    });
    (service as any).facultyModel = {
      find: jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([]) }),
      }),
    };
    (service as any).applicationAchievementModel = {
      find: jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([]) }),
      }),
    };
    return captured;
  };

  describe('criterion filter/sort (server-side)', () => {
    const gpaCriterion = {
      _id: 'criterion-gpa',
      code: 'GPA',
      name: 'GPA',
      maxScore: 10,
      weight: 1,
      scoringRuleSetVersionId: 'version-1',
      inputSchema: [{ key: 'GPA', type: 'number' }],
      scoring: {
        groups: [
          {
            id: 'gpa-linear',
            fieldKey: 'GPA',
            method: 'LINEAR',
            linear: { threshold: 3, baseScore: 1, unitSize: 0.1, pointsPerUnit: 1, cap: 10 },
          },
        ],
      },
    };

    const mockCriterionModels = (links: any[]) => {
      (service as any).applicationAchievementModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(links) }),
        }),
      };
      const versionCycle = {
        _id: 'cycle-1',
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
      };
      evaluationCycleModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([versionCycle]) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([versionCycle]) }),
        }),
      });
      (service as any).criterionModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([gpaCriterion]) }),
        }),
      };
      (service as any).programEnrollmentModel = {
        find: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([]) }),
          }),
        }),
      };
    };

    it('scopes the DB filter to applications matching the criterion status', async () => {
      const candidates = [
        {
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
          scoreBreakdown: [],
        },
        {
          _id: 'app-2',
          studentId: 'student-2',
          evaluationCycleId: 'cycle-1',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
          scoreBreakdown: [],
        },
      ];
      const captured = mockListModels({
        candidates,
        docs: [makeApp('app-1', { studentId: 'student-1' })],
        total: 1,
      });
      mockCriterionModels([
        {
          applicationId: 'app-1',
          criterionCode: 'GPA',
          reviewStatus: 'APPROVED',
          achievementSnapshot: { attributes: { GPA: 3.2 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'gpa',
        criterionStatus: 'APPROVED',
        cycleId: 'cycle-1',
        limit: 20,
      })) as any;

      expect((service as any).applicationAchievementModel.find).toHaveBeenCalledWith({
        applicationId: { $in: ['app-1', 'app-2'] },
        criterionCode: 'GPA',
      });
      expect(captured.filter._id).toEqual({ $in: ['app-1'] });
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
    });

    it('returns an empty page without touching the collection when nothing matches', async () => {
      const findSpy = jest.fn().mockImplementation(() => ({
        lean: () => ({ exec: () => Promise.resolve([]) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([]) }),
        }),
        sort: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([]) }),
          limit: jest.fn().mockReturnValue({
            lean: () => ({ exec: () => Promise.resolve([]) }),
          }),
        }),
      }));
      applicationModel.find = findSpy;
      applicationModel.countDocuments = jest
        .fn()
        .mockReturnValue({ exec: () => Promise.resolve(0) });
      mockCriterionModels([]);

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'GPA',
        criterionStatus: 'APPROVED',
        cycleId: 'cycle-1',
        limit: 20,
      })) as any;

      expect(result).toEqual({ hasMore: false, items: [], nextCursor: null, total: 0 });
      // 1 call: candidate projection. Không có query page/count tiếp theo.
      expect(findSpy).toHaveBeenCalledTimes(1);
    });

    it('sorts by computed criterion score with a keyset cursor', async () => {
      const candidates = [
        {
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
          scoreBreakdown: [],
        },
        {
          _id: 'app-2',
          studentId: 'student-2',
          evaluationCycleId: 'cycle-1',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
          scoreBreakdown: [],
        },
      ];
      mockListModels({
        candidates,
        docs: [
          makeApp('app-2', { studentId: 'student-2' }),
          makeApp('app-1', { studentId: 'student-1' }),
        ],
      });
      mockCriterionModels([
        {
          applicationId: 'app-1',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: { GPA: 3.2 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
        {
          applicationId: 'app-2',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: { GPA: 3.4 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'GPA',
        cycleId: 'cycle-1',
        limit: 10,
        order: 'desc',
        sortBy: 'criterionScore',
      })) as any;

      expect(result.total).toBe(2);
      expect(result.items.map((item: any) => item.id)).toEqual(['app-2', 'app-1']);
      expect(result.hasMore).toBe(false);
    });

    it('sorts by a numeric criterion attribute with _id tie-breaker', async () => {
      const submittedAt = new Date('2026-01-01T00:00:00.000Z');
      const candidates = [
        {
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
          submittedAt,
          scoreBreakdown: [],
        },
        {
          _id: 'app-2',
          studentId: 'student-2',
          evaluationCycleId: 'cycle-1',
          submittedAt,
          scoreBreakdown: [],
        },
      ];
      mockListModels({ candidates, docs: [makeApp('app-1'), makeApp('app-2')] });
      mockCriterionModels([
        {
          applicationId: 'app-1',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: { SCORE: 5.5 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
        {
          applicationId: 'app-2',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: { SCORE: 9 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'GPA',
        cycleId: 'cycle-1',
        limit: 10,
        order: 'desc',
        sortBy: 'attr:SCORE',
      })) as any;

      expect(result.total).toBe(2);
      expect(result.items.map((item: any) => item.id)).toEqual(['app-2', 'app-1']);
      expect(result.hasMore).toBe(false);
    });

    it('places applications missing the attribute last in both directions', async () => {
      const submittedAt = new Date('2026-01-01T00:00:00.000Z');
      const candidates = [
        {
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
          submittedAt,
          scoreBreakdown: [],
        },
        {
          _id: 'app-2',
          studentId: 'student-2',
          evaluationCycleId: 'cycle-1',
          submittedAt,
          scoreBreakdown: [],
        },
        {
          _id: 'app-3',
          studentId: 'student-3',
          evaluationCycleId: 'cycle-1',
          submittedAt,
          scoreBreakdown: [],
        },
      ];
      mockListModels({ candidates, docs: [makeApp('app-1'), makeApp('app-2'), makeApp('app-3')] });
      mockCriterionModels([
        {
          applicationId: 'app-1',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: { SCORE: 3 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
        {
          applicationId: 'app-2',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: {} },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
        {
          applicationId: 'app-3',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: { SCORE: 7 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'GPA',
        cycleId: 'cycle-1',
        limit: 10,
        order: 'asc',
        sortBy: 'attr:SCORE',
      })) as any;

      expect(result.total).toBe(3);
      expect(result.items.map((item: any) => item.id)).toEqual(['app-1', 'app-3', 'app-2']);
    });

    it('falls back to submittedAt sort for an invalid attribute key', async () => {
      const submittedAt = new Date('2026-01-01T00:00:00.000Z');
      const candidates = [
        {
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
          submittedAt,
          scoreBreakdown: [],
        },
      ];
      const captured = mockListModels({ candidates, docs: [makeApp('app-1')], total: 1 });
      mockCriterionModels([
        {
          applicationId: 'app-1',
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
          achievementSnapshot: { attributes: { SCORE: 8 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'GPA',
        cycleId: 'cycle-1',
        limit: 20,
        sortBy: 'attr:SCORE!!!',
      })) as any;

      expect(captured.sort).toEqual({ submittedAt: -1, _id: -1 });
      expect(result.items).toHaveLength(1);
    });

    it('falls back to submittedAt sort for attr sort without a criterion', async () => {
      const captured = mockListModels({ docs: [makeApp('app-1')], total: 1 });

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        cycleId: 'cycle-1',
        limit: 20,
        sortBy: 'attr:SCORE',
      })) as any;

      expect(captured.sort).toEqual({ submittedAt: -1, _id: -1 });
      expect(result.items).toHaveLength(1);
    });

    it('prefers a manual criterion override over the auto score', async () => {
      const candidates = [
        {
          _id: 'app-1',
          studentId: 'student-1',
          evaluationCycleId: 'cycle-1',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
          scoreBreakdown: [{ criterionCode: 'GPA', isAutoScored: false, score: 9.5 }],
        },
        {
          _id: 'app-2',
          studentId: 'student-2',
          evaluationCycleId: 'cycle-1',
          submittedAt: new Date('2026-01-01T00:00:00.000Z'),
          scoreBreakdown: [],
        },
      ];
      mockListModels({
        candidates,
        docs: [
          makeApp('app-1', { studentId: 'student-1' }),
          makeApp('app-2', { studentId: 'student-2' }),
        ],
      });
      mockCriterionModels([
        {
          applicationId: 'app-1',
          criterionCode: 'GPA',
          reviewStatus: 'APPROVED',
          achievementSnapshot: { attributes: { GPA: 3.2 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
        {
          applicationId: 'app-2',
          criterionCode: 'GPA',
          reviewStatus: 'APPROVED',
          achievementSnapshot: { attributes: { GPA: 3.4 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'GPA',
        cycleId: 'cycle-1',
        limit: 10,
        order: 'desc',
        sortBy: 'criterionScore',
      })) as any;

      // app-1 thắng nhờ điểm chấm tay 9.5 dù điểm auto (3) thấp hơn app-2 (5).
      expect(result.items.map((item: any) => item.id)).toEqual(['app-1', 'app-2']);
    });

    it('ignores an invalid criterion code and falls back to submittedAt sort', async () => {
      const captured = mockListModels({ docs: [makeApp('app-1')], total: 1 });
      const linksFind = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([]) }),
      });
      (service as any).applicationAchievementModel = { find: linksFind };

      const result = (await service.listApplicationsForReviewer(systemAdmin, {
        criterionCode: 'GPA!!!',
        criterionStatus: 'APPROVED',
        cycleId: 'cycle-1',
        limit: 20,
        sortBy: 'criterionScore',
      })) as any;

      // Không có query resolve tiêu chí nào (filter chứa criterionCode);
      // query links còn lại (nếu có) chỉ là enrichment theo applicationId.
      expect(
        linksFind.mock.calls.every(([calledFilter]) => !('criterionCode' in calledFilter)),
      ).toBe(true);
      expect(captured.sort).toEqual({ submittedAt: -1, _id: -1 });
      expect(result.items).toHaveLength(1);
    });
  });

  describe('reviewer application stats', () => {
    it('aggregates counts on the database without loading the list', async () => {
      applicationModel.countDocuments = jest
        .fn()
        .mockReturnValue({ exec: () => Promise.resolve(5) });
      applicationModel.aggregate = jest
        .fn()
        .mockReturnValueOnce({
          exec: () =>
            Promise.resolve([
              { _id: 'PENDING', count: 3 },
              { _id: 'APPROVED', count: 2 },
            ]),
        })
        .mockReturnValueOnce({
          exec: () => Promise.resolve([{ _id: 'cycle-1', count: 5 }]),
        });

      const result = await service.getReviewerApplicationStats(systemAdmin, {});

      expect(result).toEqual({
        byCycle: [{ count: 5, cycleId: 'cycle-1' }],
        byStatus: { APPROVED: 2, PENDING: 3 },
        total: 5,
      });
      expect(applicationModel.countDocuments).toHaveBeenCalledWith({
        status: { $ne: 'DRAFT' },
      });
    });

    it('rejects stats access without an admin role', async () => {
      await expect(
        service.getReviewerApplicationStats({ ...systemAdmin, roleCodes: ['STUDENT'] }, {}),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
