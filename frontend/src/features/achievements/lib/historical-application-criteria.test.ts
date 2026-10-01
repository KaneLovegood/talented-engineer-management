import { describe, expect, it } from 'vitest';

import { includeHistoricalApplicationCriteria } from '@/features/achievements/lib/historical-application-criteria';

describe('includeHistoricalApplicationCriteria', () => {
  it('keeps a selected criterion that no longer exists in the current cycle', () => {
    const result = includeHistoricalApplicationCriteria(
      [],
      [
        {
          achievementIds: ['achievement-1'],
          criterionCode: 'OLD_CRITERION',
          criterionCondition: 'Điều kiện ở lần 1',
          criterionName: 'Tiêu chí cũ',
          isMandatory: true,
        },
      ],
    );

    expect(result).toEqual([
      expect.objectContaining({
        code: 'OLD_CRITERION',
        condition: 'Điều kiện ở lần 1',
        isMandatory: true,
        name: 'Tiêu chí cũ',
      }),
    ]);
  });
});
