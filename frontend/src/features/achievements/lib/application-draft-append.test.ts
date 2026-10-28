import { beforeEach, describe, expect, it, vi } from 'vitest';

import { appendAchievementsToDraftSelections } from './application-draft-append';

const { getMyApplication, saveApplicationDraft, pushPendingCriterionSelection } = vi.hoisted(
  () => ({
    getMyApplication: vi.fn(),
    saveApplicationDraft: vi.fn(),
    pushPendingCriterionSelection: vi.fn(),
  }),
);

vi.mock('@/features/achievements/api/achievements.api', () => ({
  getMyApplication,
  saveApplicationDraft,
}));
vi.mock('@/features/scoring/utils/criterion-preview', () => ({ pushPendingCriterionSelection }));

describe('declaration draft synchronization', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(['DRAFT', 'NEEDS_SUPPLEMENT'])(
    'notifies the application only after its %s draft has finished saving',
    async (status) => {
      getMyApplication.mockResolvedValue({ status, selections: [], draftRevision: 4 });
      let finishSave!: () => void;
      saveApplicationDraft.mockImplementation(
        () =>
          new Promise((resolve) => {
            finishSave = () => resolve({ draftRevision: 5 });
          }),
      );
      const result = appendAchievementsToDraftSelections('cycle', 'ENGLISH', ['new']);
      await vi.waitFor(() => expect(saveApplicationDraft).toHaveBeenCalledOnce());
      expect(pushPendingCriterionSelection).not.toHaveBeenCalled();
      finishSave();
      await expect(result).resolves.toBe('appended');
      expect(pushPendingCriterionSelection).toHaveBeenCalledWith({
        cycleId: 'cycle',
        criterionCode: 'ENGLISH',
        achievementIds: ['new'],
        createdAt: expect.any(Number),
        baseDraftRevision: 4,
        draftRevision: 5,
      });
    },
  );

  it('keeps other draft edits and replaces the old evidence when supplementing', async () => {
    getMyApplication.mockResolvedValue({
      draftRevision: 7,
      applicationForm: { phone: 'old' },
      selections: [{ criterionCode: 'ENGLISH', achievementIds: ['old'] }],
      draft: {
        applicationForm: { phone: 'edited' },
        selections: [
          { criterionCode: 'ENGLISH', achievementIds: ['old'] },
          { criterionCode: 'GPA', achievementIds: ['draft-gpa'] },
        ],
      },
    });
    saveApplicationDraft.mockResolvedValue({ draftRevision: 8 });
    await appendAchievementsToDraftSelections('cycle', 'ENGLISH', ['new']);
    expect(saveApplicationDraft).toHaveBeenCalledWith(
      'cycle',
      expect.objectContaining({
        expectedDraftRevision: 7,
        applicationForm: { phone: 'edited' },
        selections: [
          { criterionCode: 'ENGLISH', achievementIds: ['new'] },
          { criterionCode: 'GPA', achievementIds: ['draft-gpa'] },
        ],
      }),
    );
    expect(pushPendingCriterionSelection).toHaveBeenCalledWith(
      expect.objectContaining({ baseDraftRevision: 7, draftRevision: 8 }),
    );
  });

  it('still makes the created evidence selectable after a failed draft save', async () => {
    getMyApplication.mockResolvedValue({ selections: [] });
    const error = new Error('network failure');
    saveApplicationDraft.mockRejectedValue(error);
    await expect(appendAchievementsToDraftSelections('cycle', 'ENGLISH', ['new'])).rejects.toBe(
      error,
    );
    expect(pushPendingCriterionSelection).toHaveBeenCalledOnce();
    const marker = pushPendingCriterionSelection.mock.calls[0]?.[0] as Record<string, unknown>;
    // A failed write proves no revision, so the receiving tab must not adopt one.
    expect(marker).not.toHaveProperty('baseDraftRevision');
    expect(marker).not.toHaveProperty('draftRevision');
  });

  it('does not resend multiple legacy IDs in another unapproved criterion', async () => {
    getMyApplication.mockResolvedValue({
      status: 'NEEDS_SUPPLEMENT',
      selections: [],
      draft: { selections: [{ criterionCode: 'OTHER', achievementIds: ['old', 'latest'] }] },
    });
    await appendAchievementsToDraftSelections('cycle', 'ENG', ['new']);
    expect(saveApplicationDraft).toHaveBeenCalledWith(
      'cycle',
      expect.objectContaining({
        selections: [
          { criterionCode: 'OTHER', achievementIds: ['latest'] },
          { criterionCode: 'ENG', achievementIds: ['new'] },
        ],
      }),
    );
  });
});
