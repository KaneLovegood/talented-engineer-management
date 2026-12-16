import { BadRequestException, NotFoundException } from '@nestjs/common';

import { ReviewScoreService } from '../../../src/achievements/services/review-score.service';
import type { AuthUser } from '../../../src/auth/auth.types';

const reviewerUser: AuthUser = {
  createdAt: null,
  email: 'coord@iuh.edu.vn',
  facultyCodes: ['FIT'],
  id: 'coord-1',
  institutionalCode: 'coord1',
  majorCodes: ['SE'],
  name: 'Coordinator',
  permissions: ['PROGRAM_CYCLE_APPROVE'],
  programIds: ['prog-1'],
  role: 'KSTN_PROGRAM_COORDINATOR',
  roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
};

function createReviewScoreFixture() {
  const session = {
    endSession: jest.fn().mockResolvedValue(undefined),
    withTransaction: jest.fn(async (cb: () => Promise<void>) => cb()),
  };
  const applicationModel = {
    findById: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        reviewRevision: 0,
        scoreBreakdown: [],
        scoringRuleSetVersionId: 'ver-1',
        status: 'PENDING',
        submissionRevision: 1,
        submittedAt: new Date('2026-10-01T00:00:00Z'),
      }),
    }),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const evaluationCycleModel = {
    findById: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: 'cycle-1',
        applicationEndAt: new Date(Date.now() - 86_400_000),
        applicationStartAt: new Date(Date.now() - 2 * 86_400_000),
        programId: 'prog-1',
        reviewEndAt: new Date(Date.now() + 86_400_000),
        scoringRuleSetSnapshot: {
          criteria: [
            { _id: 'crit-1', code: 'GPA', maxScore: 60, name: 'Điểm GPA', weight: 1 },
            { _id: 'crit-2', code: 'ENG', maxScore: 40, name: 'Ngoại ngữ', weight: 1 },
          ],
        },
        scoringRuleSetVersionId: 'ver-1',
        status: 'IN_PROGRESS',
      }),
    }),
  };
  const ruleSetVersionModel = {
    findById: jest
      .fn()
      .mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(null) }) }),
  };
  const connection = { startSession: jest.fn().mockResolvedValue(session) };
  const reviewerScope = { canReviewProgram: jest.fn().mockResolvedValue(true) };
  const reviewScoring = {
    calculateCriterionScores: jest.fn().mockResolvedValue([
      { criterionCode: 'GPA', maxScore: 60, rawScore: 45, score: 45 },
      { criterionCode: 'ENG', maxScore: 40, rawScore: 20, score: 20 },
    ]),
  };
  const applicationLocks = { lockCycleReview: jest.fn().mockResolvedValue(undefined) };

  const service = new ReviewScoreService(
    applicationModel as never,
    evaluationCycleModel as never,
    ruleSetVersionModel as never,
    connection as never,
    reviewerScope as never,
    reviewScoring as never,
    applicationLocks as never,
  );

  return { applicationModel, service };
}

describe('ReviewScoreService (QA-031)', () => {
  it('rejects unknown criterionCode with NotFoundException', async () => {
    const { service } = createReviewScoreFixture();
    await expect(
      service.updateSingleCriterionScore(reviewerUser, 'app-1', 'UNKNOWN_CODE', {
        isAutoScored: false,
        score: 10,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects manual score exceeding criterion maxScore with BadRequestException', async () => {
    const { applicationModel, service } = createReviewScoreFixture();
    await expect(
      service.updateSingleCriterionScore(reviewerUser, 'app-1', 'GPA', {
        isAutoScored: false,
        score: 95,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(applicationModel.updateOne).not.toHaveBeenCalled();
  });

  it('rejects negative manual score with BadRequestException', async () => {
    const { applicationModel, service } = createReviewScoreFixture();
    await expect(
      service.updateSingleCriterionScore(reviewerUser, 'app-1', 'GPA', {
        isAutoScored: false,
        score: -5,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(applicationModel.updateOne).not.toHaveBeenCalled();
  });

  it('updates scoreBreakdown and totalScore when manual score is within [0, maxScore]', async () => {
    const { applicationModel, service } = createReviewScoreFixture();
    const res = await service.updateSingleCriterionScore(reviewerUser, 'app-1', 'GPA', {
      isAutoScored: false,
      score: 58,
    });
    expect(res.totalScore).toBe(78);
    expect(applicationModel.updateOne).toHaveBeenCalledTimes(1);
  });
});
