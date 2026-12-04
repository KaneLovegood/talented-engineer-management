import { describe, expect, it, vi } from 'vitest';

import {
  adoptDeclaredDraftRevision,
  collectPrefillDefaults,
  resolveDeclaredDraftRevision,
  sortCriteriaMandatoryFirst,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';

describe('collectPrefillDefaults', () => {
  it('maps profile identity fields when prefill is missing', () => {
    expect(
      collectPrefillDefaults({
        prefill: null,
        studentProfile: {
          className: 'DHKTPM18A',
          cohort: 'K18',
          dateOfBirth: '2004-01-01',
          name: 'Nguyễn Văn A',
          phone: '0900000000',
          studentCode: '22684551',
        },
      }),
    ).toMatchObject({
      className: 'DHKTPM18A',
      cohortCode: 'K18',
      dateOfBirth: '2004-01-01',
      fullName: 'Nguyễn Văn A',
      phone: '0900000000',
      studentCode: '22684551',
    });
  });

  it('lets prefill win over the profile fallback', () => {
    expect(
      collectPrefillDefaults({
        prefill: {
          className: { source: 'USER', value: 'DHKTPM18B' },
          cohortCode: { source: 'PROGRAM', value: 'K19' },
          fullName: { source: 'USER', value: 'Tên từ prefill' },
          studentCode: { source: 'USER', value: '22680002' },
        } as never,
        studentProfile: {
          className: 'DHKTPM18A',
          cohort: 'K18',
          name: 'Tên từ hồ sơ',
          studentCode: '22684551',
        },
      }),
    ).toMatchObject({
      className: 'DHKTPM18B',
      cohortCode: 'K19',
      fullName: 'Tên từ prefill',
      studentCode: '22680002',
    });
  });

  it('ignores blank profile values', () => {
    expect(
      collectPrefillDefaults({
        prefill: null,
        studentProfile: { cohort: '   ', name: '', studentCode: null },
      }),
    ).not.toHaveProperty('fullName');
  });
});

describe('resolveDeclaredDraftRevision', () => {
  it('adopts a contiguous chain of declaration writes', () => {
    expect(
      resolveDeclaredDraftRevision(4, 6, [
        { baseDraftRevision: 4, draftRevision: 5 },
        { baseDraftRevision: 5, draftRevision: 6 },
      ]),
    ).toBe(6);
  });

  it('keeps the conflict when another write landed inside the chain', () => {
    expect(
      resolveDeclaredDraftRevision(4, 7, [
        { baseDraftRevision: 4, draftRevision: 5 },
        // Tab B saved revision 6 before the second declaration; this form never
        // reconciled that write.
        { baseDraftRevision: 6, draftRevision: 7 },
      ]),
    ).toBeUndefined();
  });

  it('keeps the conflict when the chain ends before the server revision', () => {
    expect(
      resolveDeclaredDraftRevision(4, 9, [{ baseDraftRevision: 4, draftRevision: 5 }]),
    ).toBeUndefined();
  });

  it('keeps the conflict when the declaration was based on a newer revision', () => {
    expect(
      resolveDeclaredDraftRevision(4, 6, [{ baseDraftRevision: 5, draftRevision: 6 }]),
    ).toBeUndefined();
  });

  it('refuses a marker left behind by a failed write', () => {
    expect(resolveDeclaredDraftRevision(4, 5, [{ baseDraftRevision: 4 }])).toBeUndefined();
    expect(resolveDeclaredDraftRevision(4, 5, [{ draftRevision: 5 }])).toBeUndefined();
  });

  it('does nothing when the form already matches the server revision', () => {
    expect(resolveDeclaredDraftRevision(4, 4, [])).toBeUndefined();
  });
});

describe('adoptDeclaredDraftRevision', () => {
  it('dispatches the verified server revision', () => {
    const dispatch = vi.fn();
    const queryClient = {
      getQueryData: () => ({ draftRevision: 5 }),
    } as unknown as Parameters<typeof adoptDeclaredDraftRevision>[0]['queryClient'];

    adoptDeclaredDraftRevision({
      currentRevision: 4,
      cycleId: 'cycle-1',
      dispatch,
      markers: [{ baseDraftRevision: 4, draftRevision: 5 }],
      queryClient,
    });

    expect(dispatch).toHaveBeenCalledWith({ draftRevision: 5, type: 'draft_revision' });
  });

  it('keeps the form revision when the cache moved past the declaration', () => {
    const dispatch = vi.fn();
    const queryClient = {
      getQueryData: () => ({ draftRevision: 9 }),
    } as unknown as Parameters<typeof adoptDeclaredDraftRevision>[0]['queryClient'];

    adoptDeclaredDraftRevision({
      currentRevision: 4,
      cycleId: 'cycle-1',
      dispatch,
      markers: [{ baseDraftRevision: 4, draftRevision: 5 }],
      queryClient,
    });

    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('sortCriteriaMandatoryFirst', () => {
  it('places mandatory criteria first while preserving relative order in each group', () => {
    const input = [
      { code: 'ENG', isMandatory: false },
      { code: 'PAPER', isMandatory: false },
      { code: 'DRL', isMandatory: true },
      { code: 'ACTIVITY', isMandatory: false },
      { code: 'GPA', isMandatory: true },
    ];

    const result = sortCriteriaMandatoryFirst(input);

    expect(result.map((item) => item.code)).toEqual(['DRL', 'GPA', 'ENG', 'PAPER', 'ACTIVITY']);
    expect(input.map((item) => item.code)).toEqual(['ENG', 'PAPER', 'DRL', 'ACTIVITY', 'GPA']);
  });
});
