import { BadRequestException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { type AchievementsTestMocks, createAchievementsMocks } from './achievements-test-setup';
import { CriteriaAppraisalService } from './services/criteria-appraisal.service';
import { CriteriaAppraisalPageService } from './services/criteria-appraisal-page.service';
import { ReviewScoringService } from './services/review-scoring.service';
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

describe('CriteriaAppraisalService', () => {
  let service: CriteriaAppraisalService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let authUserModel: any;
  let evaluationCycleModel: any;

  const appraisalAdmin: AuthUser = {
    createdAt: null,
    email: 'admin@example.com',
    facultyCodes: [],
    id: 'admin-1',
    institutionalCode: 'admin',
    majorCodes: [],
    name: 'Admin',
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
    const scoring = new ReviewScoringService(
      mocks.ruleSetVersionModel as never,
      mocks.criterionModel as never,
      mocks.applicationModel as never,
      mocks.applicationAchievementModel as never,
    );
    const page = new CriteriaAppraisalPageService(
      mocks.authUserModel as never,
      mocks.applicationModel as never,
      scope,
    );
    service = new CriteriaAppraisalService(
      mocks.applicationModel as never,
      mocks.applicationAchievementModel as never,
      mocks.evaluationCycleModel as never,
      mocks.authUserModel as never,
      mocks.criterionModel as never,
      mocks.achievementTypeModel as never,
      mocks.ruleSetVersionModel as never,
      scope,
      scoring,
      page,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('criteria appraisal pagination (server-side)', () => {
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

    const mockAppraisalModels = (pageDocs: any[], candidates: any[], links: any[]) => {
      evaluationCycleModel.findById = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          academicYear: '2026',
          applicationEndAt: new Date('2026-12-31T00:00:00.000Z'),
          intakePaused: false,
          name: 'Cycle 1',
          programId: 'program-1',
          scoringRuleSetVersionId: 'version-1',
          status: 'IN_PROGRESS',
        }),
      });
      mocks.criterionModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([gpaCriterion]) }),
        sort: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([gpaCriterion]) }),
        }),
      });
      applicationModel.find = jest.fn().mockImplementation(() => ({
        lean: () => ({ exec: () => Promise.resolve(pageDocs) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(candidates) }),
        }),
      }));
      applicationModel.countDocuments = jest
        .fn()
        .mockReturnValue({ exec: () => Promise.resolve(2) });
      mocks.applicationAchievementModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(links) }),
      });
      evaluationCycleModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([]) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () =>
              Promise.resolve([
                {
                  _id: 'cycle-1',
                  scoringRuleSetVersionId: 'version-1',
                },
              ]),
          }),
        }),
      });
      authUserModel.find = jest.fn().mockReturnValue({
        lean: () => ({
          exec: () =>
            Promise.resolve([
              { _id: 'student-1', institutionalCode: 'MSSV-1', name: 'Nguyen Van An' },
              { _id: 'student-2', institutionalCode: 'MSSV-2', name: 'Tran Thi Binh' },
            ]),
        }),
        select: jest.fn().mockReturnValue({
          lean: () => ({
            exec: () =>
              Promise.resolve([
                { _id: 'student-1', institutionalCode: 'MSSV-1', name: 'Nguyen Van An' },
                { _id: 'student-2', institutionalCode: 'MSSV-2', name: 'Tran Thi Binh' },
              ]),
          }),
        }),
      });
      mocks.achievementTypeModel.find = jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve([]) }),
      });
      jest
        .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
        .mockResolvedValue([]);
    };

    const fullAppDoc = (id: string, studentId: string) => ({
      _id: id,
      applicationForm: {},
      evaluationCycleId: 'cycle-1',
      scoreBreakdown: [],
      status: 'PENDING',
      studentId,
      studyPlan: {},
      submissionMethod: 'ONLINE',
      submittedAt: null,
      totalScore: { toString: () => '0' },
      updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    });

    it('scores only the requested page instead of the whole cycle', async () => {
      const candidates = [
        {
          _id: 'app-1',
          evaluationCycleId: 'cycle-1',
          scoreBreakdown: [],
          studentId: 'student-1',
          submittedAt: null,
        },
        {
          _id: 'app-2',
          evaluationCycleId: 'cycle-1',
          scoreBreakdown: [],
          studentId: 'student-2',
          submittedAt: null,
        },
      ];
      const links = candidates.map((candidate, index) => ({
        applicationId: candidate._id,
        criterionCode: 'GPA',
        reviewStatus: 'PENDING',
        achievementSnapshot: { attributes: { GPA: index === 0 ? 3.2 : 3.4 } },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      }));
      mockAppraisalModels([fullAppDoc('app-2', 'student-2')], candidates, links);
      const calculateSpy = jest.spyOn(
        ReviewScoringService.prototype as any,
        'calculateCriterionScores',
      );

      const result = await service.getCriteriaAppraisalForReviewer(
        appraisalAdmin,
        'cycle-1',
        undefined,
        { criterionCode: 'GPA', limit: 1, sortBy: 'score' },
      );

      expect(result.total).toBe(2);
      expect(result.submittedTotal).toBe(2);
      expect(result.cycleTotal).toBe(2);
      expect(result.hasMore).toBe(true);
      expect(typeof result.nextCursor).toBe('string');
      // Trang 1 (limit 1, sort điểm giảm dần): app-2 (5đ) trước app-1 (3đ).
      expect(result.rows.map((row: any) => row.applicationId)).toEqual(['app-2']);
      // Chỉ chấm chi tiết đúng hồ sơ trong trang, không chấm cả đợt.
      expect(calculateSpy).toHaveBeenCalledTimes(1);
      expect(calculateSpy).toHaveBeenCalledWith(
        'app-2',
        'version-1',
        'PREVIEW',
        expect.any(Object),
      );
    });

    it('rejects a paged appraisal without a valid criterion code', async () => {
      evaluationCycleModel.findById = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          applicationEndAt: new Date('2026-12-31T00:00:00.000Z'),
          programId: 'program-1',
          scoringRuleSetVersionId: 'version-1',
          status: 'IN_PROGRESS',
        }),
      });
      mocks.criterionModel.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
        }),
      });
      await expect(
        service.getCriteriaAppraisalForReviewer(appraisalAdmin, 'cycle-1', undefined, {
          criterionCode: '!!!',
          limit: 20,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
