import { describe, expect, it, vi } from 'vitest';

import { pushPendingCriterionSelection } from '@/features/scoring/utils/criterion-preview';

import { createScreen, queryClient } from './stepper-effects-test-harness';

describe('application screen initialization', () => {
  it('ignores legacy cache even when its timestamp is newer than the server', () => {
    localStorage.setItem(
      'draft-1',
      JSON.stringify({
        applicationForm: { phone: 'old cached' },
        savedAt: 3000,
      }),
    );
    const screen = createScreen({
      application: {
        applicationForm: { phone: 'new server' },
        draftRevision: 2,
        lastSavedAt: new Date(2000).toISOString(),
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
    });
    const restored = screen.render();
    expect(restored.applicationForm.phone).toBe('new server');
    expect(restored.draftRevision).toBe(2);
  });

  it('loads the server after conflict reload even if autosave rewrote the stale cache', () => {
    // The old screen can keep autosaving until the user follows the reload instruction.
    localStorage.setItem(
      'draft-1',
      JSON.stringify({
        applicationForm: { phone: 'old cached' },
        draftRevision: 1,
        savedAt: 3000,
      }),
    );
    const screen = createScreen({
      application: {
        applicationForm: { phone: 'new server' },
        draftRevision: 2,
        lastSavedAt: new Date(2000).toISOString(),
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
    });
    expect(screen.render().applicationForm.phone).toBe('new server');
    expect(screen.getState().draftRevision).toBe(2);
    screen.render();
    expect(JSON.parse(localStorage.getItem('draft-1')!).draftRevision).toBe(2);
  });

  it('keeps a returned supplement draft through the edit-mode render', () => {
    localStorage.setItem(
      'draft-1',
      JSON.stringify({
        applicationForm: { fullName: 'Unsaved supplement' },
        draftRevision: 1,
        applicationStatus: 'NEEDS_SUPPLEMENT',
        editingSubmitted: true,
        selections: { ENG: ['old'] },
        step: 3,
        savedAt: 1000,
      }),
    );
    pushPendingCriterionSelection({
      cycleId: 'cycle-1',
      criterionCode: 'ENG',
      achievementIds: ['new'],
      createdAt: 2000,
    });
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Server student' },
        lastSavedAt: new Date(2000).toISOString(),
        selections: [],
        status: 'NEEDS_SUPPLEMENT',
      },
      canEditSubmitted: true,
      readOnly: true,
      draftCacheKey: 'draft-1',
    });
    expect(screen.render().applicationForm.fullName).toBe('Unsaved supplement');
    const restored = screen.render({ readOnly: false, editingSubmitted: true });
    expect(restored.applicationForm.fullName).toBe('Unsaved supplement');
    expect(restored.selections.ENG).toEqual(['new']);
    expect(restored.step).toBe(3);
  });
  it('retains unsaved fields, other selections and the current step after declaring evidence', () => {
    localStorage.setItem(
      'draft-1',
      JSON.stringify({
        applicationForm: { fullName: 'Unsaved student' },
        draftRevision: 1,
        selections: { ENG: ['old'], TRAINING: ['retained'] },
        step: 3,
        savedAt: 1000,
      }),
    );
    pushPendingCriterionSelection({
      cycleId: 'cycle-1',
      criterionCode: 'ENG',
      achievementIds: ['new'],
      createdAt: 2000,
    });
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Server student' },
        lastSavedAt: new Date(2000).toISOString(),
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
    });
    const restored = screen.render();
    expect(restored.applicationForm.fullName).toBe('Unsaved student');
    expect(restored.step).toBe(3);
    expect(restored.selections).toEqual({ ENG: ['new'], TRAINING: ['retained'] });
  });
  it('initializes a loaded draft and fills its empty fields from the profile', () => {
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Saved student', studentCode: '22680001' },
        selections: [],
        status: 'DRAFT',
      },
    });

    expect(screen.render().initialized).toBe(true);
    expect(screen.render().applicationForm).toMatchObject({
      className: 'DHHTTT18A',
      dateOfBirth: '2004-01-01',
      fullName: 'Saved student',
      phone: '0900000000',
      studentCode: '22680001',
    });
    expect(screen.render().applicationForm.className).toBe('DHHTTT18A');
  });

  it.each([false, true])(
    'does not initialize without a loaded application (success=%s)',
    (success) => {
      const screen = createScreen({ application: null, applicationQueryIsSuccess: success });

      expect(screen.render().initialized).toBe(false);
      expect(screen.render().applicationForm).toEqual({});
    },
  );

  it('does not initialize from cached query data while the request is unsuccessful', () => {
    const screen = createScreen({ applicationQueryIsSuccess: false });

    expect(screen.render().initialized).toBe(false);
    expect(screen.render().applicationForm).toEqual({});
  });

  it('restores a newer local draft before filling missing profile information', () => {
    localStorage.setItem(
      'draft-1',
      JSON.stringify({
        applicationForm: { fullName: 'Local student' },
        draftRevision: 1,
        savedAt: 2000,
      }),
    );
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Server student' },
        lastSavedAt: new Date(1000).toISOString(),
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
    });

    screen.render();
    expect(screen.render().applicationForm).toMatchObject({
      className: 'DHHTTT18A',
      fullName: 'Local student',
    });
  });

  it('loads a historical form without filling it from the current profile', () => {
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Historical student' },
        selections: [],
        status: 'PENDING',
      },
      isHistory: true,
      readOnly: true,
    });

    expect(screen.render().initialized).toBe(true);
    expect(screen.render().applicationForm).toEqual({ fullName: 'Historical student' });
  });

  it('restores explicit resubmit choices from the cached draft', () => {
    localStorage.setItem(
      'draft-1',
      JSON.stringify({
        applicationForm: { fullName: 'Unsaved student' },
        explicitResubmitIds: ['proof-1'],
        draftRevision: 1,
        selections: {},
        savedAt: 2000,
      }),
    );
    const setExplicitResubmitIds = vi.fn();
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Server student' },
        lastSavedAt: new Date(1000).toISOString(),
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
      setExplicitResubmitIds,
    });

    screen.render();
    expect(setExplicitResubmitIds).toHaveBeenLastCalledWith(['proof-1']);
  });

  it('persists explicit resubmit choices in the draft cache', () => {
    const screen = createScreen({
      application: {
        applicationForm: {},
        id: 'app-1',
        selections: [],
        status: 'NEEDS_SUPPLEMENT',
      },
      canEditSubmitted: true,
      draftCacheKey: 'draft-1',
      editingSubmitted: true,
      explicitResubmitIds: ['proof-1'],
    });

    screen.render();
    // Render thứ hai autosave sau khi màn hình đã khởi tạo xong.
    screen.render();
    expect(JSON.parse(localStorage.getItem('draft-1') ?? '{}').explicitResubmitIds).toEqual([
      'proof-1',
    ]);
  });

  it('does not re-initialize when the same application record is refetched', () => {
    const application = {
      applicationForm: { fullName: 'Student' },
      id: 'app-1',
      selections: [],
      status: 'DRAFT',
    };
    const screen = createScreen({ application });

    screen.render();
    // Refetch (ví dụ quay lại tab) trả về object mới nhưng cùng bản ghi.
    screen.render({ application: { ...application } });

    expect(screen.dispatched.filter((action) => action.type === 'initialize')).toHaveLength(1);
  });

  it('keeps the initialization guard when the sync effect runs again for the same record', () => {
    const application = {
      applicationForm: { fullName: 'Student' },
      draftRevision: 4,
      id: 'app-1',
      selections: [],
      status: 'DRAFT',
    };
    const screen = createScreen({ application });

    screen.render();
    // A new dependency identity re-runs the effect while the record key is
    // unchanged: the ref must still hold the initialized key.
    screen.render({ setExpandedCriteria: () => {} });

    expect(screen.dispatched.filter((action) => action.type === 'initialize')).toHaveLength(1);
  });

  it('keeps the edited form revision when a refetch returns a newer draft', () => {
    const application = {
      applicationForm: { fullName: 'Student' },
      draftRevision: 4,
      id: 'app-1',
      selections: [],
      status: 'DRAFT',
    };
    const screen = createScreen({ application });

    expect(screen.render().draftRevision).toBe(4);
    // Tab khác vừa lưu: bản refetch có revision mới nhưng form đang sửa vẫn
    // giữ revision cũ, nên lần lưu sau bị backend chặn thay vì ghi đè.
    expect(screen.render({ application: { ...application, draftRevision: 9 } }).draftRevision).toBe(
      4,
    );
  });

  it('persists the form revision with the cached draft', () => {
    const screen = createScreen({
      application: {
        applicationForm: {},
        draftRevision: 4,
        id: 'app-1',
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
    });

    screen.render();
    // Autosave runs after the screen has been initialized.
    screen.render();
    expect(JSON.parse(localStorage.getItem('draft-1') ?? '{}').draftRevision).toBe(4);
  });

  it('loads the server when another tab left a newer timestamp on an obsolete cache', () => {
    localStorage.setItem(
      'draft-1',
      JSON.stringify({
        applicationForm: { fullName: 'Unsaved student' },
        draftRevision: 1,
        savedAt: 2000,
      }),
    );
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Server student' },
        draftRevision: 2,
        id: 'app-1',
        lastSavedAt: new Date(1000).toISOString(),
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
    });

    expect(screen.render().draftRevision).toBe(2);
    expect(screen.getState().applicationForm.fullName).toBe('Server student');
  });

  it.each(['DRAFT', 'NEEDS_SUPPLEMENT'] as const)(
    'preserves an omitted criterion when returning to a %s draft with new evidence',
    async (status) => {
      localStorage.setItem(
        'draft-1',
        JSON.stringify({
          applicationForm: { fullName: 'Unsaved student' },
          applicationStatus: status,
          draftRevision: 4,
          savedAt: 3000,
          selections: { OPT: [] },
        }),
      );
      pushPendingCriterionSelection({
        cycleId: 'cycle-1',
        criterionCode: 'ENG',
        achievementIds: ['new'],
        createdAt: 4000,
        baseDraftRevision: 4,
        draftRevision: 5,
      });
      queryClient.getQueryData.mockReturnValue({ draftRevision: 5 });
      const screen = createScreen({
        application: {
          applicationForm: { fullName: 'Server student' },
          draftRevision: 5,
          lastSavedAt: new Date(2000).toISOString(),
          selections: [{ criterionCode: 'OPT', achievementIds: ['returned'] }],
          status,
        },
        canEditSubmitted: status === 'NEEDS_SUPPLEMENT',
        draftCacheKey: 'draft-1',
      });
      expect(screen.render().applicationForm.fullName).toBe('Unsaved student');
      expect(screen.getState().selections).toMatchObject({ ENG: ['new'], OPT: [] });
      await vi.waitFor(() => expect(screen.getState().draftRevision).toBe(5));
    },
  );

  it('adopts a declaration revision that chains from the form base', async () => {
    pushPendingCriterionSelection({
      cycleId: 'cycle-1',
      criterionCode: 'ENG',
      achievementIds: ['new'],
      createdAt: 2000,
      baseDraftRevision: 4,
      draftRevision: 5,
    });
    queryClient.getQueryData.mockReturnValue({ draftRevision: 5 });
    const screen = createScreen({
      application: {
        applicationForm: {},
        draftRevision: 4,
        id: 'app-1',
        selections: [],
        status: 'DRAFT',
      },
    });

    screen.render();

    await vi.waitFor(() => expect(screen.getState().draftRevision).toBe(5));
  });

  it('keeps the conflict when the server moved past the declaration', async () => {
    pushPendingCriterionSelection({
      cycleId: 'cycle-1',
      criterionCode: 'ENG',
      achievementIds: ['new'],
      createdAt: 2000,
      baseDraftRevision: 4,
      draftRevision: 5,
    });
    // Another tab saved revision 9 on top; this form never reconciled it.
    queryClient.getQueryData.mockReturnValue({ draftRevision: 9 });
    const screen = createScreen({
      application: {
        applicationForm: {},
        draftRevision: 4,
        id: 'app-1',
        selections: [],
        status: 'DRAFT',
      },
    });

    screen.render();
    await vi.waitFor(() => expect(queryClient.getQueryData).toHaveBeenCalled());

    expect(screen.getState().draftRevision).toBe(4);
  });

  it('re-initializes when the application record changes', () => {
    const screen = createScreen({
      application: { applicationForm: {}, id: 'app-1', selections: [], status: 'DRAFT' },
    });

    screen.render();
    screen.render({
      application: {
        applicationForm: {},
        id: 'app-1',
        selections: [],
        status: 'SUBMITTED',
      },
    });

    expect(screen.dispatched.filter((action) => action.type === 'initialize')).toHaveLength(2);
  });
});
