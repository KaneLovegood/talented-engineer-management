import { computeResubmissionDiff } from '../../../src/achievements/lib/resubmission-diff';
import { SubmissionContentService } from '../../../src/achievements/services/submission-content.service';

jest.mock('uuid', () => ({ v7: () => 'new-line' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: { createForClass: () => ({ index: jest.fn() }) },
}));

describe('supplementing selected criteria and adding undeclared criteria', () => {
  const approved = {
    _id: 'approved-line',
    criterionCode: 'GPA',
    sourceAchievementId: 'approved',
    contentFingerprint: 'approved-v1',
    reviewStatus: 'APPROVED',
    reviewerComment: 'Đạt',
    reviewedSubmissionRevision: 1,
  };
  const supplement = {
    _id: 'supplement-line',
    criterionCode: 'ENG',
    sourceAchievementId: 'old',
    contentFingerprint: 'old-v1',
    reviewStatus: 'NEEDS_SUPPLEMENT',
  };
  const submissionLines = [
    {
      criterionCode: 'GPA',
      sourceAchievementId: 'approved',
      contentFingerprint: 'approved-v1',
      achievementSnapshot: {},
    },
    {
      criterionCode: 'ENG',
      sourceAchievementId: 'replacement',
      contentFingerprint: 'replacement-v1',
      achievementSnapshot: {},
    },
    {
      criterionCode: 'NEW',
      sourceAchievementId: 'new',
      contentFingerprint: 'new-v1',
      achievementSnapshot: {},
    },
  ];
  const input = {
    acknowledgeInvalidation: true,
    currentLinks: [approved, supplement],
    currentRevision: 1,
    lockedAlreadySubmitted: true,
    lockedApplicationStatus: 'NEEDS_SUPPLEMENT',
    submissionLines,
  };

  it('allows replacing requested evidence and declaring a previously absent criterion', () => {
    const diff = computeResubmissionDiff(input);
    expect([...diff.changedKeys]).toEqual(['ENG::replacement', 'NEW::new']);
    expect(diff.removedLinks).toEqual([supplement]);
    expect(diff.affectedKeys.has('GPA::approved')).toBe(false);
  });

  it('requires changed evidence even when the returned evidence is copied to a new ID', () => {
    expect(() =>
      computeResubmissionDiff({
        ...input,
        submissionLines: submissionLines.map((line) =>
          line.criterionCode === 'ENG' ? { ...line, contentFingerprint: 'old-v1' } : line,
        ),
      }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RETURNED_CRITERION_UNCHANGED',
          criterionCode: 'ENG',
        }),
      }),
    );
  });

  it('allows omitting a returned line after required criteria have been validated', () => {
    const diff = computeResubmissionDiff({
      ...input,
      submissionLines: submissionLines.filter((line) => line.criterionCode !== 'ENG'),
    });
    expect(diff.removedLinks).toEqual([supplement]);
    expect([...diff.changedKeys]).toEqual(['NEW::new']);
  });

  it.each(['PENDING', 'REJECTED', 'NEEDS_SUPPLEMENT'])(
    'allows replacing %s evidence while retaining approved evidence',
    (reviewStatus) => {
      expect(() =>
        computeResubmissionDiff({
          ...input,
          currentLinks: [approved, { ...supplement, reviewStatus }],
        }),
      ).not.toThrow();
    },
  );

  it('keeps the approved result and sends only new or replaced content to review', async () => {
    const applications = { updateOne: jest.fn() };
    const service = new SubmissionContentService(applications as never, {} as never);
    const diff = computeResubmissionDiff(input);
    await service.replaceSubmittedContent({
      ...diff,
      currentRevision: 1,
      lockedAlreadySubmitted: true,
      lockedApplication: { _id: 'application' },
      session: {} as never,
      submissionLines,
    });
    expect(applications.updateOne).toHaveBeenCalledWith(
      { _id: 'application' },
      {
        $set: {
          attachedAchievements: [
            expect.objectContaining({
              _id: 'approved-line',
              reviewStatus: 'APPROVED',
              reviewerComment: 'Đạt',
              reviewedSubmissionRevision: 1,
            }),
            expect.objectContaining({
              sourceAchievementId: 'replacement',
              reviewStatus: 'PENDING',
              isResubmitted: true,
            }),
            expect.objectContaining({ sourceAchievementId: 'new', reviewStatus: 'PENDING' }),
          ],
        },
      },
      expect.anything(),
    );
  });

  it.each(['remove', 'edit', 'resubmit'])(
    'blocks attempts to %s approved evidence',
    (operation) => {
      const lines =
        operation === 'remove'
          ? submissionLines.filter((line) => line.criterionCode !== 'GPA')
          : submissionLines.map((line) =>
              operation === 'edit' && line.criterionCode === 'GPA'
                ? { ...line, contentFingerprint: 'edited' }
                : line,
            );
      expect(() =>
        computeResubmissionDiff({
          ...input,
          submissionLines: lines,
          resubmitAchievementIds: operation === 'resubmit' ? ['approved'] : undefined,
        }),
      ).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({ code: 'APPROVED_ACHIEVEMENT_IMMUTABLE' }),
        }),
      );
    },
  );
});
