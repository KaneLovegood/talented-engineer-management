import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useStepperMutations } from './use-stepper-mutations';

const { saveApplicationDraft, submitApplication, setQueryData } = vi.hoisted(() => ({
  saveApplicationDraft: vi.fn(),
  submitApplication: vi.fn(),
  setQueryData: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({
  useMutation: (options: unknown) => options,
  useQueryClient: () => ({ setQueryData }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/features/achievements/api/achievements.api', () => ({
  saveApplicationDraft,
  submitApplication,
}));

describe('submit draft revision synchronization', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(['DRAFT', 'NEEDS_SUPPLEMENT'])(
    'keeps the saved %s draft revision when the submit request fails',
    async (status) => {
      const saved = { id: 'app', status, draftRevision: 5, submissionRevision: 1 };
      saveApplicationDraft.mockResolvedValue(saved);
      const error = new Error('submit connection failed');
      submitApplication.mockImplementation(() => {
        expect(setQueryData).toHaveBeenCalledWith(
          ['achievements', 'applications', 'current', 'cycle'],
          saved,
        );
        return Promise.reject(error);
      });
      // Exercise mutation functions directly; no browser or HTTP side effects.
      // eslint-disable-next-line react-hooks/rules-of-hooks -- Hooks are supplied by the test harness.
      const mutations = useStepperMutations({
        application: { ...saved, draftRevision: 4 },
        applicationPayload: {
          selections: [],
          applicationForm: {},
          studyPlan: { items: [] },
          submissionMethod: 'ONLINE',
        },
        cycleId: 'cycle',
        dispatch: vi.fn(),
        draftCacheKey: null,
        onApplicationChanged: vi.fn(),
        setActiveTab: vi.fn(),
        setLastSavedAt: vi.fn(),
        setShowWithdrawConfirm: vi.fn(),
        step: 4,
        user: null,
      });
      const submit = mutations.submitMutation as unknown as { mutationFn: () => Promise<unknown> };
      await expect(submit.mutationFn()).rejects.toBe(error);
      expect(saveApplicationDraft).toHaveBeenCalledWith(
        'cycle',
        expect.objectContaining({
          expectedDraftRevision: 4,
        }),
      );
      expect(submitApplication).toHaveBeenCalledWith(
        'cycle',
        expect.objectContaining({
          expectedSubmissionRevision: 1,
        }),
      );
    },
  );
});
