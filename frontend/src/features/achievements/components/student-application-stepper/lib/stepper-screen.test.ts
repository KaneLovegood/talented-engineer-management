import { describe, expect, it } from 'vitest';

import type { StudentApplication } from '@/features/achievements/types/achievement.types';

import { applicationScreenReducer, initialScreenState } from './stepper-screen';

describe('supplement selections', () => {
  it('replaces the previous evidence when a declaration tab reports a new one', () => {
    const state = { ...initialScreenState, selections: { ENG: ['old'], GPA: ['approved'] } };
    const next = applicationScreenReducer(state, {
      type: 'merge_select',
      criterionCode: 'ENG',
      ids: ['new'],
    });
    expect(next.selections).toEqual({ ENG: ['new'], GPA: ['approved'] });
  });

  it('restores the current supplement draft instead of the old submission', () => {
    const application = {
      status: 'NEEDS_SUPPLEMENT',
      selections: [{ criterionCode: 'ENG', achievementIds: ['old'] }],
      applicationForm: { fullName: 'Old name' },
      draft: {
        applicationForm: { fullName: 'Edited name' },
        selections: [
          { criterionCode: 'ENG', achievementIds: ['new'] },
          { criterionCode: 'NEW', achievementIds: ['added'] },
        ],
      },
    } as unknown as StudentApplication;
    const next = applicationScreenReducer(initialScreenState, { type: 'initialize', application });
    expect(next.applicationForm.fullName).toBe('Edited name');
    expect(next.selections).toEqual({ ENG: ['new'], NEW: ['added'] });
  });

  it('keeps only the latest choice from an old accumulated marker', () => {
    const next = applicationScreenReducer(initialScreenState, {
      type: 'merge_select',
      criterionCode: 'ENG',
      ids: ['old', 'new'],
    });
    expect(next.selections.ENG).toEqual(['new']);
  });

  it('retains approved submitted evidence even if a stale draft removed it', () => {
    const application = {
      selections: [
        {
          criterionCode: 'GPA',
          achievementIds: ['approved'],
          items: [{ sourceAchievementId: 'approved', reviewStatus: 'APPROVED' }],
        },
      ],
      draft: { selections: [{ criterionCode: 'ENG', achievementIds: ['replacement'] }] },
    } as unknown as StudentApplication;
    const next = applicationScreenReducer(initialScreenState, { type: 'initialize', application });
    expect(next.selections).toEqual({ ENG: ['replacement'], GPA: ['approved'] });
  });

  it('shows the submitted content when viewing a historical record', () => {
    const application = {
      applicationForm: { fullName: 'Submitted' },
      selections: [{ criterionCode: 'ENG', achievementIds: ['submitted'] }],
      draft: {
        applicationForm: { fullName: 'Draft' },
        selections: [{ criterionCode: 'ENG', achievementIds: ['draft'] }],
      },
    } as unknown as StudentApplication;
    const next = applicationScreenReducer(initialScreenState, {
      type: 'initialize',
      application,
      useDraft: false,
    });
    expect(next.applicationForm.fullName).toBe('Submitted');
    expect(next.selections.ENG).toEqual(['submitted']);
  });
});

describe('cached draft revision', () => {
  it('restores the revision stored with the cached form', () => {
    const application = {
      applicationForm: { phone: 'server-new' },
      draftRevision: 2,
      selections: [],
      status: 'DRAFT',
    } as unknown as StudentApplication;
    const next = applicationScreenReducer(initialScreenState, {
      type: 'initialize',
      application,
      cachedDraft: {
        applicationForm: { phone: 'local-old' },
        draftRevision: 1,
        savedAt: 300,
      },
    });

    expect(next.applicationForm.phone).toBe('local-old');
    expect(next.draftRevision).toBe(1);
  });

  it('ignores legacy cached fields rather than assigning them the server revision', () => {
    const application = {
      applicationForm: { phone: 'server-new' },
      draftRevision: 2,
      selections: [],
      status: 'DRAFT',
    } as unknown as StudentApplication;
    const next = applicationScreenReducer(initialScreenState, {
      type: 'initialize',
      application,
      cachedDraft: { applicationForm: { phone: 'local' }, savedAt: 300 },
    });

    expect(next.draftRevision).toBe(2);
    expect(next.applicationForm.phone).toBe('server-new');
  });

  it('uses the server revision when no draft is restored', () => {
    const application = {
      applicationForm: { phone: 'server' },
      draftRevision: 2,
      selections: [],
      status: 'DRAFT',
    } as unknown as StudentApplication;
    const next = applicationScreenReducer(initialScreenState, {
      type: 'initialize',
      application,
    });

    expect(next.applicationForm.phone).toBe('server');
    expect(next.draftRevision).toBe(2);
  });
});
