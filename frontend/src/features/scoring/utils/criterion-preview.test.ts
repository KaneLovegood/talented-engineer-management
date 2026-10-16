import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  consumePendingCriterionSelections,
  pushPendingCriterionSelection,
} from './criterion-preview';

describe('pending criterion selection markers', () => {
  afterEach(() => vi.unstubAllGlobals());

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
