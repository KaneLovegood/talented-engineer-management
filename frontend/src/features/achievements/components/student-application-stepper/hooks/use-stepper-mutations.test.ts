import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useStepperMutations } from './use-stepper-mutations';

const { invalidateQueries, notification, saveApplicationDraft, setQueryData, submitApplication } =
  vi.hoisted(() => ({
    invalidateQueries: vi.fn(),
    notification: { error: vi.fn(), info: vi.fn(), success: vi.fn() },
    saveApplicationDraft: vi.fn(),
    setQueryData: vi.fn(),
    submitApplication: vi.fn(),
  }));

vi.mock('@tanstack/react-query', () => ({
  useMutation: (options: unknown) => options,
  useQueryClient: () => ({ invalidateQueries, setQueryData }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/features/achievements/api/achievements.api', () => ({
  saveApplicationDraft,
  submitApplication,
}));
vi.mock('@/lib/notification', () => ({ notification }));

function createMutations(overrides: Partial<Parameters<typeof useStepperMutations>[0]> = {}) {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the hook is exercised directly in unit tests.
  return useStepperMutations({
    applicationPayload: {
      applicationForm: {},
      selections: [],
      studyPlan: { items: [] },
      submissionMethod: 'ONLINE',
    },
    cycleId: 'cycle',
    dispatch: vi.fn(),
    draftCacheKey: null,
    draftRevision: 4,
    onApplicationChanged: vi.fn(),
    setActiveTab: vi.fn(),
    setLastSavedAt: vi.fn(),
    setShowWithdrawConfirm: vi.fn(),
    step: 4,
    user: null,
    ...overrides,
  });
}

describe('submit draft revision synchronization', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    'APPLICATION_SUBMISSION_CHANGED',
    'APPLICATION_STATUS_CONFLICT',
    'CYCLE_CRITERIA_VERSION_CONFLICT',
  ])('preserves cached input from other tabs after %s', (code) => {
    localStorage.setItem('draft-1', 'unsaved form');
    const mutations = createMutations({ draftCacheKey: 'draft-1' });
    const save = mutations.saveDraftMutation as unknown as { onError: (error: unknown) => void };
    save.onError({ response: { data: { code } } });
    expect(localStorage.getItem('draft-1')).toBe('unsaved form');
  });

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

      const mutations = createMutations();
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

  it('preserves cached input while refreshing after a submission conflict', async () => {
    localStorage.setItem('draft-1', 'unsaved form from another tab');
    const mutations = createMutations({ draftCacheKey: 'draft-1' });
    await mutations.refreshAfterSubmitConflict();
    expect(localStorage.getItem('draft-1')).toBe('unsaved form from another tab');
  });

  it('keeps the cache restorable after a network failure', () => {
    localStorage.setItem('draft-1', 'unsaved form');
    const mutations = createMutations({ draftCacheKey: 'draft-1' });
    const save = mutations.saveDraftMutation as unknown as { onError: (error: unknown) => void };
    save.onError(new Error('network unavailable'));
    expect(localStorage.getItem('draft-1')).toBe('unsaved form');
  });

  it('adopts the revision returned by a successful draft save', () => {
    const dispatch = vi.fn();
    const saved = { id: 'app', status: 'DRAFT', draftRevision: 5, submissionRevision: 0 };
    const mutations = createMutations({ dispatch });

    const save = mutations.saveDraftMutation as unknown as { onSuccess: (app: unknown) => void };
    save.onSuccess(saved);

    expect(dispatch).toHaveBeenCalledWith({ draftRevision: 5, type: 'draft_revision' });
  });

  it('reports a stale draft revision instead of sending the refetched one', () => {
    const dispatch = vi.fn();
    const mutations = createMutations({ dispatch });

    const save = mutations.saveDraftMutation as unknown as { onError: (error: unknown) => void };
    save.onError({ response: { data: { code: 'APPLICATION_SUBMISSION_CHANGED' } } });

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['achievements', 'applications', 'current', 'cycle'],
    });
    expect(notification.error).toHaveBeenCalledWith(expect.stringContaining('tải lại trang'));
    expect(dispatch).not.toHaveBeenCalled();
  });
});
