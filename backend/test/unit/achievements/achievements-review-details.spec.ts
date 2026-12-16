import { NotFoundException } from '@nestjs/common';

import type { AchievementsService } from '../../../src/achievements/achievements.service';
import { ReviewScoringService } from '../../../src/achievements/services/review-scoring.service';
import { ReviewerApplicationsService } from '../../../src/achievements/services/reviewer-applications.service';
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

describe('AchievementsService - review details', () => {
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
    authUserModel.findById = jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
    (service as any).ruleSetVersionModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({ criteria: [] }) }),
        }),
      }),
    };
    (service as any).achievementTypeModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
      }),
    };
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

  it('rejects a System Administrator decision for a draft application', async () => {
    const application = {
      evaluationCycleId: 'cycle-1',
      save: jest.fn(),
      status: 'DRAFT',
    };
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(application),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
    });
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});

    await expect(
      service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' }),
    ).rejects.toMatchObject({
      response: { code: 'APPLICATION_NOT_SUBMITTED' },
    });
    expect(application.save).not.toHaveBeenCalled();
  });

  it('rejects a System Administrator decision before review starts', async () => {
    const application = {
      evaluationCycleId: 'cycle-1',
      save: jest.fn(),
      status: 'PENDING',
    };
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(application),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'DRAFT' }),
    });
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});

    await expect(
      service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' }),
    ).rejects.toMatchObject({
      response: { code: 'CYCLE_REVIEW_NOT_ACTIVE' },
    });
    expect(application.save).not.toHaveBeenCalled();
  });

  it('requires a reason before a System Administrator rejects an application', async () => {
    const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    const application = {
      evaluationCycleId: 'cycle-1',
      result: 'PENDING',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    (service as any).auditModel = auditModel;
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(application),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
    });
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});

    await expect(
      service.updateApplicationStatus(systemAdmin, 'application-1', { status: 'REJECTED' }),
    ).rejects.toMatchObject({ response: { code: 'APPLICATION_DECISION_REASON_REQUIRED' } });
    expect(auditModel.create).not.toHaveBeenCalled();
  });

  it('calculates FINAL scores before persisting a reviewer decision', async () => {
    const application = {
      evaluationCycleId: 'cycle-1',
      result: 'PENDING',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(application),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});
    // Đợt không có tiêu chí bắt buộc: REJECTED vẫn được phép.
    (service as any).ruleSetVersionModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({ criteria: [] }) }),
        session: jest.fn().mockReturnThis(),
      }),
    };
    const calculateCriterionScores = jest
      .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
      .mockResolvedValue([]);

    await service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'REJECTED',
      reason: 'Không đạt',
    });

    expect(calculateCriterionScores).toHaveBeenCalledWith(
      'application-1',
      'version-1',
      'FINAL',
      expect.objectContaining({
        app: expect.anything(),
      }),
    );
  });

  it('persists manual scores instead of auto scores for the same criterion', async () => {
    const application = {
      evaluationCycleId: 'cycle-1',
      result: 'PENDING',
      save: jest.fn().mockResolvedValue(undefined),
      scoreBreakdown: [],
      status: 'PENDING',
      totalScore: { toString: () => '0' },
    };
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(application),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});
    // Đợt không có tiêu chí bắt buộc: REJECTED vẫn được phép.
    (service as any).ruleSetVersionModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({ criteria: [] }) }),
        session: jest.fn().mockReturnThis(),
      }),
    };
    jest
      .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
      .mockResolvedValue([
        { criterionCode: 'GPA', isAutoScored: true, score: 4 },
        { criterionCode: 'CONDUCT_SCORE', isAutoScored: true, score: 2 },
      ]);

    await service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'REJECTED',
      reason: 'Không đạt',
      scoreBreakdown: [{ criterionCode: 'GPA', isAutoScored: false, score: 3 }],
    });

    expect(application.scoreBreakdown).toEqual([
      { criterionCode: 'GPA', isAutoScored: false, score: 3 },
      { criterionCode: 'CONDUCT_SCORE', isAutoScored: true, score: 2 },
    ]);
    expect(application.totalScore.toString()).toBe('5');
  });
});
