import { ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { type AchievementsTestMocks, createAchievementsMocks } from './achievements-test-setup';
import { ApplicationTransitionHistoryService } from './services/application-transition-history.service';
import { ReviewScoringService } from './services/review-scoring.service';
import { ReviewerApplicationsService } from './services/reviewer-applications.service';
import { ReviewerListEnrichService } from './services/reviewer-list-enrich.service';
import { ReviewerListQueryService } from './services/reviewer-list-query.service';
import { ReviewerScopeService } from './services/reviewer-scope.service';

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

describe('ReviewerApplicationsService', () => {
  let service: ReviewerApplicationsService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let authUserModel: any;
  let evaluationCycleModel: any;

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

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ applicationModel, authUserModel, evaluationCycleModel } = mocks);
    const scope = new ReviewerScopeService(
      mocks.evaluationCycleModel as never,
      mocks.applicationModel as never,
      mocks.programModel as never,
      mocks.applicationAchievementModel as never,
      mocks.criterionModel as never,
    );
    const listQuery = new ReviewerListQueryService(
      mocks.authUserModel as never,
      mocks.applicationModel as never,
      scope,
    );
    const enrich = new ReviewerListEnrichService(
      mocks.authUserModel as never,
      mocks.evaluationCycleModel as never,
      mocks.programModel as never,
      mocks.facultyModel as never,
      mocks.applicationAchievementModel as never,
      mocks.programEnrollmentModel as never,
      mocks.criterionModel as never,
    );
    const scoring = new ReviewScoringService(
      mocks.ruleSetVersionModel as never,
      mocks.criterionModel as never,
      mocks.applicationModel as never,
      mocks.applicationAchievementModel as never,
    );
    const transitions = new ApplicationTransitionHistoryService(
      mocks.applicationTransitionModel as never,
      mocks.auditModel as never,
    );
    service = new ReviewerApplicationsService(
      mocks.applicationModel as never,
      mocks.applicationAchievementModel as never,
      mocks.evaluationCycleModel as never,
      mocks.authUserModel as never,
      mocks.criterionModel as never,
      mocks.achievementTypeModel as never,
      scope,
      listQuery,
      enrich,
      scoring,
      transitions,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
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
      const scope = new ReviewerScopeService(
        mocks.evaluationCycleModel as never,
        mocks.applicationModel as never,
        mocks.programModel as never,
        mocks.applicationAchievementModel as never,
        mocks.criterionModel as never,
      );

      const result = await scope.getReviewerApplicationStats(systemAdmin, {});

      expect(result).toEqual({
        byCycle: [{ count: 5, cycleId: 'cycle-1' }],
        byStatus: { APPROVED: 2, PENDING: 3 },
        total: 5,
      });
      expect(applicationModel.countDocuments).toHaveBeenCalledWith({
        status: { $ne: 'DRAFT' },
      });
    });

    it('includes submission method and unsubmitted counts when cycleId is provided', async () => {
      applicationModel.countDocuments = jest
        .fn()
        .mockReturnValueOnce({ exec: () => Promise.resolve(12) })
        .mockReturnValueOnce({ exec: () => Promise.resolve(3) });
      applicationModel.aggregate = jest
        .fn()
        .mockReturnValueOnce({
          exec: () =>
            Promise.resolve([
              { _id: 'APPROVED', count: 7 },
              { _id: 'PENDING', count: 5 },
            ]),
        })
        .mockReturnValueOnce({
          exec: () => Promise.resolve([{ _id: 'cycle-1', count: 12 }]),
        })
        .mockReturnValueOnce({
          exec: () =>
            Promise.resolve([
              { _id: 'ONLINE', count: 10 },
              { _id: 'PAPER', count: 2 },
            ]),
        });
      const scope = new ReviewerScopeService(
        mocks.evaluationCycleModel as never,
        mocks.applicationModel as never,
        mocks.programModel as never,
        mocks.applicationAchievementModel as never,
        mocks.criterionModel as never,
      );

      const result = await scope.getReviewerApplicationStats(systemAdmin, { cycleId: 'cycle-1' });

      expect(result).toEqual({
        byCycle: [{ count: 12, cycleId: 'cycle-1' }],
        byStatus: { APPROVED: 7, PENDING: 5 },
        bySubmissionMethod: { ONLINE: 10, PAPER: 2 },
        total: 12,
        unsubmittedCount: 3,
      });
    });

    it('rejects stats access without an admin role', async () => {
      const scope = new ReviewerScopeService(
        mocks.evaluationCycleModel as never,
        mocks.applicationModel as never,
        mocks.programModel as never,
        mocks.applicationAchievementModel as never,
        mocks.criterionModel as never,
      );
      await expect(
        scope.getReviewerApplicationStats({ ...systemAdmin, roleCodes: ['STUDENT'] }, {}),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('reviewer application details', () => {
    it('does not return a draft application through reviewer details', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ status: 'DRAFT' }),
      });

      await expect(service.getApplicationDetails(systemAdmin, 'application-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('calculates a PREVIEW breakdown for reviewer details', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          scoreBreakdown: [],
          status: 'PENDING',
          studentId: 'student-1',
          totalScore: { toString: () => '0' },
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ scoringRuleSetVersionId: 'version-1' }),
      });
      authUserModel.findById = jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
      mocks.applicationAchievementModel.find = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      });
      mocks.criterionModel.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        }),
      });
      mocks.achievementTypeModel.find = jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      });
      const calculateCriterionScores = jest
        .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
        .mockResolvedValue([]);

      await service.getApplicationDetails(systemAdmin, 'application-1');

      expect(calculateCriterionScores).toHaveBeenCalledWith(
        'application-1',
        'version-1',
        'PREVIEW',
        expect.objectContaining({
          app: expect.anything(),
          criteria: expect.any(Array),
          achievements: expect.any(Array),
        }),
      );
    });
  });
});
