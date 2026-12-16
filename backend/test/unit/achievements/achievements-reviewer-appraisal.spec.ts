import { BadRequestException } from '@nestjs/common';

import type { AchievementsService } from '../../../src/achievements/achievements.service';
import { ReviewScoringService } from '../../../src/achievements/services/review-scoring.service';
import type { AuthUser } from '../../../src/auth/auth.types';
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

describe('AchievementsService - reviewer appraisal', () => {
  let service: AchievementsService;
  let authUserModel: any;
  let evaluationCycleModel: any;
  let applicationModel: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    authUserModel = harness.authUserModel;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('criteria appraisal pagination (server-side)', () => {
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

    const mockAppraisalModels = (pageDocs: any[], candidates: any[]) => {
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
      (service as any).ruleSetVersionModel = {
        find: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            lean: () => ({
              exec: () => Promise.resolve([{ _id: 'version-1', criteria: [gpaCriterion] }]),
            }),
          }),
          lean: () => ({
            exec: () => Promise.resolve([{ _id: 'version-1', criteria: [gpaCriterion] }]),
          }),
        }),
        findById: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            lean: () => ({
              exec: () => Promise.resolve({ _id: 'version-1', criteria: [gpaCriterion] }),
            }),
          }),
          lean: () => ({
            exec: () => Promise.resolve({ _id: 'version-1', criteria: [gpaCriterion] }),
          }),
        }),
      };
      applicationModel.find = jest.fn().mockImplementation(() => ({
        lean: () => ({ exec: () => Promise.resolve(pageDocs) }),
        select: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve(candidates) }),
        }),
      }));
      applicationModel.countDocuments = jest
        .fn()
        .mockReturnValue({ exec: () => Promise.resolve(2) });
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
      (service as any).achievementTypeModel = {
        find: jest.fn().mockReturnValue({
          lean: () => ({ exec: () => Promise.resolve([]) }),
        }),
      };
      jest
        .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
        .mockResolvedValue([]);
    };

    const fullAppDoc = (id: string, studentId: string, attachedAchievements: any[] = []) => ({
      _id: id,
      applicationForm: {},
      attachedAchievements,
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
      const app1Attachments = [
        {
          achievementSnapshot: { attributes: { GPA: 3.2 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
        },
      ];
      const app2Attachments = [
        {
          achievementSnapshot: { attributes: { GPA: 3.4 } },
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
          criterionCode: 'GPA',
          reviewStatus: 'PENDING',
        },
      ];
      const candidates = [
        {
          _id: 'app-1',
          attachedAchievements: app1Attachments,
          evaluationCycleId: 'cycle-1',
          scoreBreakdown: [],
          studentId: 'student-1',
          submittedAt: null,
        },
        {
          _id: 'app-2',
          attachedAchievements: app2Attachments,
          evaluationCycleId: 'cycle-1',
          scoreBreakdown: [],
          studentId: 'student-2',
          submittedAt: null,
        },
      ];
      mockAppraisalModels([fullAppDoc('app-2', 'student-2', app2Attachments)], candidates);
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
      (service as any).ruleSetVersionModel = {
        findById: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({
              exec: jest.fn().mockResolvedValue({ _id: 'version-1', criteria: [] }),
            }),
          }),
        }),
      };
      await expect(
        service.getCriteriaAppraisalForReviewer(appraisalAdmin, 'cycle-1', undefined, {
          criterionCode: '!!!',
          limit: 20,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
