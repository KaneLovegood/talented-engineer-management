import { describe, expect, it } from 'vitest';

import {
  describeResubmissionImpact,
  invalidatedImpactLines,
} from '@/features/achievements/lib/application-resubmission';
import type { StudentApplication } from '@/features/achievements/types/achievement.types';

const baseApplication = {
  selections: [
    {
      criterionCode: 'GPA',
      criterionName: 'Điểm GPA',
      achievementIds: ['ach-a'],
      items: [
        {
          id: 'line-a',
          sourceAchievementId: 'ach-a',
          reviewStatus: 'APPROVED',
          snapshot: { title: 'Bảng điểm' },
        },
      ],
    },
    {
      criterionCode: 'ENG',
      criterionName: 'Ngoại ngữ',
      achievementIds: ['ach-b'],
      items: [{ id: 'line-b', sourceAchievementId: 'ach-b', reviewStatus: 'PENDING' }],
    },
  ],
} as unknown as StudentApplication;

describe('describeResubmissionImpact', () => {
  it('marks removed and explicitly requested lines, keeps silent lines out', () => {
    const impact = describeResubmissionImpact({
      application: baseApplication,
      draftSelections: [{ criterionCode: 'GPA', achievementIds: ['ach-a'] }],
      explicitResubmitIds: ['line-a'],
    });
    expect(impact).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'EXPLICIT', sourceAchievementId: 'ach-a' }),
        expect.objectContaining({ kind: 'REMOVED', sourceAchievementId: 'ach-b' }),
      ]),
    );
    expect(impact.some((line) => line.kind === 'ADDED')).toBe(false);
  });

  it('lists added lines without invalidation', () => {
    const impact = describeResubmissionImpact({
      application: baseApplication,
      draftSelections: [
        { criterionCode: 'GPA', achievementIds: ['ach-a'] },
        { criterionCode: 'ENG', achievementIds: ['ach-b'] },
        { criterionCode: 'RES', achievementIds: ['ach-c'] },
      ],
      explicitResubmitIds: [],
    });
    expect(impact).toEqual([
      expect.objectContaining({ kind: 'ADDED', sourceAchievementId: 'ach-c' }),
    ]);
    expect(invalidatedImpactLines(impact)).toEqual([]);
  });

  it('surfaces decided lines for the confirmation copy', () => {
    const impact = describeResubmissionImpact({
      application: baseApplication,
      draftSelections: [{ criterionCode: 'GPA', achievementIds: ['ach-a'] }],
      explicitResubmitIds: ['ach-a'],
    });
    const invalidated = invalidatedImpactLines(impact);
    expect(invalidated.map((line) => line.sourceAchievementId)).toContain('ach-a');
    expect(invalidated.every((line) => line.previousReviewStatus !== 'PENDING')).toBe(true);
  });
});
