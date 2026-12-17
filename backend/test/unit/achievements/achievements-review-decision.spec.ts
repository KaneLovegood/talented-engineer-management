import { ForbiddenException } from '@nestjs/common';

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

describe('AchievementsService - review decisions', () => {
  let service: AchievementsService;
  let evaluationCycleModel: any;
  let applicationModel: any;
  let programModel: any;
  let session: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
    programModel = harness.programModel;
    session = harness.session;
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

  it('blocks REJECTED when every mandatory criterion is approved (optional-only failure)', async () => {
    const query = (result: unknown) => ({
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });
    const application = {
      attachedAchievements: [
        { criterionCode: 'GPA', reviewStatus: 'APPROVED' },
        { criterionCode: 'LANG', reviewStatus: 'REJECTED' },
      ],
      evaluationCycleId: 'cycle-1',
      save: jest.fn(),
      status: 'PENDING',
    };
    applicationModel.findById.mockReturnValue(query(application));
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    (service as any).ruleSetVersionModel = {
      findById: jest
        .fn()
        .mockReturnValue(
          query({ _id: 'version-1', criteria: [{ code: 'GPA', isMandatory: true, name: 'GPA' }] }),
        ),
    };

    await expect(
      service.updateApplicationStatus(systemAdmin, 'application-1', {
        status: 'REJECTED',
        reason: 'Không đạt',
      }),
    ).rejects.toMatchObject({
      response: { code: 'REJECTED_REQUIRES_MANDATORY_FAILURE' },
    });
    expect(application.save).not.toHaveBeenCalled();
  });

  it('allows REJECTED when a mandatory criterion is rejected', async () => {
    const query = (result: unknown) => ({
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });
    const application = {
      attachedAchievements: [{ criterionCode: 'GPA', reviewStatus: 'REJECTED' }],
      evaluationCycleId: 'cycle-1',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    applicationModel.findById.mockReturnValue(query(application));
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    (service as any).ruleSetVersionModel = {
      findById: jest
        .fn()
        .mockReturnValue(
          query({ _id: 'version-1', criteria: [{ code: 'GPA', isMandatory: true, name: 'GPA' }] }),
        ),
    };
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});
    jest
      .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
      .mockResolvedValue([]);

    await service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'REJECTED',
      reason: 'Không đạt',
    });

    expect(applicationModel.updateOne).toHaveBeenCalled();
    expect(application.status).toBe('REJECTED');
  });

  it.each([false, true])('guards early rejection (has supplement: %s)', async (hasSupplement) => {
    const query = (result: unknown) => ({
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });
    const application = {
      attachedAchievements: [
        { criterionCode: 'GPA', reviewStatus: 'REJECTED', reviewerComment: 'Không đạt' },
        { criterionCode: 'LANG', reviewStatus: 'PENDING' },
      ],
      evaluationCycleId: 'cycle-1',
      status: 'PENDING',
    };
    if (hasSupplement) {
      application.attachedAchievements.push({
        criterionCode: 'CONDUCT',
        reviewStatus: 'NEEDS_SUPPLEMENT',
        reviewerComment: 'Thiếu minh chứng',
      });
    }
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    applicationModel.findById.mockReturnValue(query(application));
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    (service as any).ruleSetVersionModel = {
      findById: jest
        .fn()
        .mockReturnValue(
          query({ _id: 'version-1', criteria: [{ code: 'GPA', isMandatory: true, name: 'GPA' }] }),
        ),
    };
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});
    jest
      .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
      .mockResolvedValue([]);

    const decision = service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'REJECTED',
      reason: 'Không đạt',
    });

    if (hasSupplement) {
      await expect(decision).rejects.toMatchObject({
        response: { code: 'APPLICATION_REVIEW_INCOMPLETE' },
      });
      expect(applicationModel.updateOne).not.toHaveBeenCalled();
      return;
    }

    await decision;
    expect(applicationModel.updateOne).toHaveBeenCalled();
    expect(application.status).toBe('REJECTED');
  });

  it.each(['PENDING', 'APPROVED'])('guards supplement requests (%s)', async (otherStatus) => {
    const query = (result: unknown) => ({
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });
    const application = {
      attachedAchievements: [
        {
          criterionCode: 'GPA',
          reviewStatus: 'NEEDS_SUPPLEMENT',
          reviewerComment: 'Thiếu bảng điểm',
        },
        { criterionCode: 'LANG', reviewStatus: otherStatus },
      ],
      evaluationCycleId: 'cycle-1',
      status: 'PENDING',
    };
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    applicationModel.findById.mockReturnValue(query(application));
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
    });
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});

    const decision = service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'NEEDS_SUPPLEMENT',
      reason: 'Thiếu bảng điểm',
    });

    if (otherStatus === 'PENDING') {
      await expect(decision).rejects.toMatchObject({
        response: { code: 'APPLICATION_REVIEW_INCOMPLETE' },
      });
      expect(applicationModel.updateOne).not.toHaveBeenCalled();
      return;
    }

    await decision;
    expect(applicationModel.updateOne).toHaveBeenCalled();
    expect(application.status).toBe('NEEDS_SUPPLEMENT');
  });

  it('audits each matched achievement review with its prior state', async () => {
    const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    const achievements = [
      {
        _id: 'application-achievement-1',
        sourceAchievementId: 'achievement-1',
        reviewStatus: 'PENDING',
        reviewerComment: null,
      },
      {
        _id: 'application-achievement-2',
        sourceAchievementId: 'achievement-1',
        reviewStatus: 'REJECTED',
        reviewerComment: 'Missing proof',
      },
    ];
    (service as any).auditModel = auditModel;
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue({
        attachedAchievements: achievements,
        evaluationCycleId: 'cycle-1',
        status: 'PENDING',
      }),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'IN_PROGRESS' }),
    });
    (service as any).studentAchievementModel = {
      findById: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(null),
      }),
    };

    await service.updateAchievementReviewStatus(systemAdmin, 'application-1', 'achievement-1', {
      status: 'APPROVED',
    });

    expect(auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          action: 'APPLICATION_ACHIEVEMENT_REVIEWED',
          actorRole: 'SYSTEM_ADMINISTRATOR',
          actorUserId: systemAdmin.id,
          entityId: 'application-achievement-1',
          entityType: 'APPLICATION_ACHIEVEMENT',
          reason: null,
        }),
      ],
      { session },
    );
    expect(auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          entityId: 'application-achievement-2',
          beforeState: { reviewerComment: 'Missing proof', reviewStatus: 'REJECTED' },
          afterState: { reviewerComment: null, reviewStatus: 'APPROVED' },
        }),
      ],
      { session },
    );
  });

  it('overwrites an admitted result when the reviewer changes the decision to rejected', async () => {
    const application = {
      evaluationCycleId: 'cycle-1',
      result: 'ADMITTED',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'APPROVED',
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

    await service.updateApplicationStatus(reviewer, 'application-1', {
      status: 'REJECTED',
      reason: 'Không đạt',
    });

    expect(application).toMatchObject({ status: 'REJECTED' });
  });

  it('rejects a Major Head outside the application program major', async () => {
    const application = {
      evaluationCycleId: 'cycle-1',
      result: 'PENDING',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(application),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ programId: 'program-2', status: 'IN_PROGRESS' }),
    });
    programModel.findById.mockReturnValue({
      lean: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ majorCode: 'CS' }),
      }),
    });
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});

    await expect(
      service.updateApplicationStatus(
        { ...reviewer, majorCodes: ['SE'], programIds: [], roleCodes: ['MAJOR_HEAD'] },
        'application-1',
        { status: 'REJECTED', reason: 'Không đạt' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects reviewer decisions after the cycle is finalized', async () => {
    const application = {
      evaluationCycleId: 'cycle-1',
      result: 'PENDING',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    applicationModel.findById.mockReturnValue({
      session: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(application),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: null,
        status: 'ENDED',
      }),
    });
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});

    await expect(
      service.updateApplicationStatus(reviewer, 'application-1', {
        status: 'REJECTED',
        reason: 'Không đạt',
      }),
    ).rejects.toMatchObject({ response: { code: 'CYCLE_REVIEW_NOT_ACTIVE' } });

    expect(applicationModel.updateOne).not.toHaveBeenCalled();
    expect(application).toMatchObject({ status: 'PENDING' });
  });

  it('rejects an achievement review for an unopened cycle', async () => {
    applicationModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ evaluationCycleId: 'cycle-1' }),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ programId: 'program-1', status: 'DRAFT' }),
    });
    (service as any).studentAchievementModel = {
      findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
    };

    await expect(
      service.updateAchievementReviewStatus(reviewer, 'application-1', 'achievement-1', {
        status: 'APPROVED',
      }),
    ).rejects.toMatchObject({
      response: { code: 'CYCLE_REVIEW_NOT_ACTIVE' },
    });
  });

  it('reads embedded attachedAchievements on REJECTED', async () => {
    const query = (result: unknown) => ({
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });
    const application = {
      _id: 'application-1',
      attachedAchievements: [{ criterionCode: 'GPA', reviewStatus: 'REJECTED' }],
      evaluationCycleId: 'cycle-1',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    applicationModel.findById.mockReturnValue(query(application));
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    (service as any).ruleSetVersionModel = {
      findById: jest
        .fn()
        .mockReturnValue(
          query({ _id: 'version-1', criteria: [{ code: 'GPA', isMandatory: true, name: 'GPA' }] }),
        ),
    };
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});
    jest
      .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
      .mockResolvedValue([]);

    await service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'REJECTED',
      reason: 'Không đạt tiêu chí bắt buộc',
    });

    expect(applicationModel.updateOne).toHaveBeenCalled();
  });

  it('blocks APPROVED below minimumRequiredScore and allows REJECTED when score is below floor', async () => {
    const query = (result: unknown) => ({
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });
    const baseApp = {
      _id: 'application-1',
      attachedAchievements: [{ criterionCode: 'GPA', reviewStatus: 'APPROVED' }],
      evaluationCycleId: 'cycle-1',
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        minimumRequiredScore: { toString: () => '80' },
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    (service as any).ruleSetVersionModel = {
      findById: jest
        .fn()
        .mockReturnValue(
          query({ _id: 'version-1', criteria: [{ code: 'GPA', isMandatory: true, name: 'GPA' }] }),
        ),
    };
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});
    jest
      .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
      .mockResolvedValue([{ criterionCode: 'GPA', isAutoScored: true, score: 65 }]);

    applicationModel.findById.mockReturnValue(query({ ...baseApp }));
    await expect(
      service.updateApplicationStatus(systemAdmin, 'application-1', {
        status: 'APPROVED',
      }),
    ).rejects.toMatchObject({
      response: { code: 'APPLICATION_BELOW_MINIMUM_SCORE' },
    });
    expect(applicationModel.updateOne).not.toHaveBeenCalled();

    applicationModel.findById.mockReturnValue(query({ ...baseApp }));
    await service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'REJECTED',
      reason: 'Tổng điểm chưa đạt mức tối thiểu',
    });
    expect(applicationModel.updateOne).toHaveBeenCalled();
  });

  it('preserves saved manual scores from app.scoreBreakdown when finishing review without explicit scoreBreakdown', async () => {
    const query = (result: unknown) => ({
      select: jest.fn().mockReturnThis(),
      session: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(result),
    });
    const appWithManualScore = {
      _id: 'application-1',
      attachedAchievements: [
        { criterionCode: 'GPA', reviewStatus: 'APPROVED' },
        { criterionCode: 'ENG', reviewStatus: 'APPROVED' },
      ],
      evaluationCycleId: 'cycle-1',
      scoreBreakdown: [
        { criterionCode: 'GPA', isAutoScored: false, rawScore: 20, score: 20 },
        { criterionCode: 'ENG', isAutoScored: true, rawScore: 10, score: 10 },
      ],
      save: jest.fn().mockResolvedValue(undefined),
      status: 'PENDING',
    };
    (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
    applicationModel.findById.mockReturnValue(query(appWithManualScore));
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        programId: 'program-1',
        scoringRuleSetVersionId: 'version-1',
        status: 'IN_PROGRESS',
      }),
    });
    (service as any).ruleSetVersionModel = {
      findById: jest.fn().mockReturnValue(
        query({
          _id: 'version-1',
          criteria: [
            { code: 'GPA', isMandatory: true, name: 'Thành tích học tập' },
            { code: 'ENG', isMandatory: false, name: 'Chứng chỉ tiếng Anh' },
          ],
        }),
      ),
    };
    jest
      .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
      .mockResolvedValue({});
    jest
      .spyOn(ReviewScoringService.prototype as any, 'calculateCriterionScores')
      .mockResolvedValue([
        { criterionCode: 'GPA', isAutoScored: true, rawScore: 30, score: 30 },
        { criterionCode: 'ENG', isAutoScored: true, rawScore: 10, score: 10 },
      ]);

    await service.updateApplicationStatus(systemAdmin, 'application-1', {
      status: 'APPROVED',
    });

    const updateCall = applicationModel.updateOne.mock.calls.at(-1)?.[1]?.$set;
    expect(updateCall.totalScore.toString()).toBe('30');
    expect(updateCall.scoreBreakdown).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ criterionCode: 'GPA', isAutoScored: false, score: 20 }),
        expect.objectContaining({ criterionCode: 'ENG', isAutoScored: true, score: 10 }),
      ]),
    );
  });
});
