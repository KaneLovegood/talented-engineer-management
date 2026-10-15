import type { AuthUser } from '../auth/auth.types';
import { chain, createFacadeHarness } from './achievements-facade-test-setup';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: { createForClass: () => ({ index: jest.fn() }) },
}));

const reviewer: AuthUser = {
  createdAt: null,
  email: 'reviewer@example.com',
  facultyCodes: [],
  id: 'reviewer-1',
  institutionalCode: 'reviewer',
  majorCodes: [],
  name: 'Reviewer',
  programIds: [],
  roleCodes: ['SYSTEM_ADMINISTRATOR'],
};

function setup(embedded: boolean) {
  const harness = createFacadeHarness();
  const achievement = {
    _id: 'link-1',
    sourceAchievementId: 'source-1',
    criterionCode: 'PUBLICATION',
    achievementSnapshot: { title: 'Publication' },
    reviewStatus: 'APPROVED',
    reviewerComment: 'Original review',
  };
  const application = {
    _id: 'app-1',
    evaluationCycleId: 'cycle-1',
    status: 'PENDING',
    submissionRevision: 2,
    reviewRevision: 3,
    ...(embedded
      ? { attachedAchievements: [achievement], attachedAchievementsMigratedAt: new Date() }
      : {}),
  };
  harness.applicationModel.findById.mockReturnValue(chain(application));
  harness.applicationAchievementModel.find.mockReturnValue(chain([achievement]));
  harness.evaluationCycleModel.findById.mockReturnValue(
    chain({ _id: 'cycle-1', programId: 'program-1', status: 'IN_PROGRESS' }),
  );
  const auditModel = { create: jest.fn().mockResolvedValue(undefined) };
  Object.assign(harness.service, { auditModel });
  return { ...harness, application, auditModel };
}

afterEach(() => jest.restoreAllMocks());

describe.each([true, false])('criterion re-review (embedded=%s)', (embedded) => {
  it.each(['REJECTED', 'NEEDS_SUPPLEMENT', 'APPROVED'] as const)(
    'changes an approved criterion to %s and records the prior decision',
    async (status) => {
      const { service, applicationModel, applicationAchievementModel, auditModel, session } =
        setup(embedded);

      const result = await service.updateAchievementReviewStatus(reviewer, 'app-1', 'source-1', {
        status,
        comment: 'Corrected review',
        expectedSubmissionRevision: 2,
        expectedReviewRevision: 3,
      });

      expect(result).toMatchObject({ status, comment: 'Corrected review', updatedCount: 1 });
      expect(applicationAchievementModel.updateMany).toHaveBeenCalledWith(
        { applicationId: 'app-1', $or: [{ _id: 'source-1' }, { sourceAchievementId: 'source-1' }] },
        { $set: { reviewStatus: status, reviewerComment: 'Corrected review' } },
        { session },
      );
      expect(applicationModel.updateOne).toHaveBeenCalledWith(
        { _id: 'app-1', submissionRevision: 2, reviewRevision: 3 },
        { $inc: { reviewRevision: 1 } },
        { session },
      );
      expect(auditModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            entityId: 'link-1',
            actorUserId: reviewer.id,
            beforeState: { reviewStatus: 'APPROVED', reviewerComment: 'Original review' },
            afterState: { reviewStatus: status, reviewerComment: 'Corrected review' },
          }),
        ],
        { session },
      );
    },
  );

  it.each(['REJECTED', 'NEEDS_SUPPLEMENT'] as const)('requires a reason for %s', async (status) => {
    const { service, applicationModel } = setup(embedded);

    await expect(
      service.updateAchievementReviewStatus(reviewer, 'app-1', 'source-1', {
        status,
        comment: ' ',
      }),
    ).rejects.toMatchObject({ response: { code: 'ACHIEVEMENT_REVIEW_REASON_REQUIRED' } });
    expect(applicationModel.updateOne).not.toHaveBeenCalled();
  });

  it('rejects a review based on a stale revision', async () => {
    const { service, applicationModel } = setup(embedded);

    await expect(
      service.updateAchievementReviewStatus(reviewer, 'app-1', 'source-1', {
        status: 'REJECTED',
        comment: 'Corrected review',
        expectedReviewRevision: 2,
      }),
    ).rejects.toMatchObject({ response: { code: 'APPLICATION_REVIEW_CHANGED' } });
    expect(applicationModel.updateOne).not.toHaveBeenCalled();
  });

  it('does not change a criterion after the application is finalized', async () => {
    const { service, application, applicationModel } = setup(embedded);
    application.status = 'APPROVED';

    await expect(
      service.updateAchievementReviewStatus(reviewer, 'app-1', 'source-1', {
        status: 'REJECTED',
        comment: 'Corrected review',
      }),
    ).rejects.toMatchObject({ response: { code: 'APPLICATION_NOT_PENDING_REVIEW' } });
    expect(applicationModel.updateOne).not.toHaveBeenCalled();
  });
});
