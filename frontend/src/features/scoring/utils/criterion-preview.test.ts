import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ActiveCycleCriterion } from '@/features/achievements/types/achievement.types';

import {
  consumePendingCriterionSelections,
  CRITERION_PREVIEW_STORAGE_KEY,
  openOfficialCriterionForm,
  pushPendingCriterionSelection,
} from './criterion-preview';

describe('pending criterion selection markers', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opens the official form through in-app navigation with its application return URL', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const open = vi.fn();
    vi.stubGlobal('window', { open });
    const navigate = vi.fn();
    openOfficialCriterionForm({
      criterion: {
        code: 'ENG',
        name: 'English',
        inputSchema: [],
      } as unknown as ActiveCycleCriterion,
      cycleId: 'cycle',
      returnHref: '/dashboard/cycles?cycleId=cycle',
      navigate,
    });
    expect(navigate).toHaveBeenCalledWith('/preview/criterion');
    expect(open).not.toHaveBeenCalled();
    expect(JSON.parse(storage.get(CRITERION_PREVIEW_STORAGE_KEY)!)).toMatchObject({
      official: {
        cycleId: 'cycle',
        criterionCode: 'ENG',
        returnHref: '/dashboard/cycles?cycleId=cycle',
      },
    });
  });

  it('replaces the old marker for the same criterion and retains other criteria', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    const base = { cycleId: 'cycle', createdAt: 1 };
    pushPendingCriterionSelection({ ...base, criterionCode: 'ENG', achievementIds: ['old'] });
    pushPendingCriterionSelection({ ...base, criterionCode: 'NEW', achievementIds: ['added'] });
    pushPendingCriterionSelection({
      ...base,
      criterionCode: 'ENG',
      achievementIds: ['replacement'],
    });
    expect(consumePendingCriterionSelections('cycle')).toEqual([
      expect.objectContaining({ criterionCode: 'NEW', achievementIds: ['added'] }),
      expect.objectContaining({ criterionCode: 'ENG', achievementIds: ['replacement'] }),
    ]);
    expect(consumePendingCriterionSelections('cycle')).toEqual([]);
  });
});
