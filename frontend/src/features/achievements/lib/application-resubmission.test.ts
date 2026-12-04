import { describe, expect, it } from 'vitest';

import {
  addedImpactLines,
  describeResubmissionImpact,
  invalidatedImpactLines,
  mergeServerResubmissionImpact,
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

  it('enriches added lines with criterion name and achievement title', () => {
    const impact = describeResubmissionImpact({
      achievements: [{ id: 'ach-c', title: 'Giải Nhất ICPC' }],
      application: baseApplication,
      criteria: [{ code: 'RES', name: 'Nghiên cứu khoa học' }],
      draftSelections: [
        { criterionCode: 'GPA', achievementIds: ['ach-a'] },
        { criterionCode: 'ENG', achievementIds: ['ach-b'] },
        { criterionCode: 'RES', achievementIds: ['ach-c'] },
      ],
      explicitResubmitIds: [],
    });
    expect(addedImpactLines(impact)).toEqual([
      expect.objectContaining({
        criterionCode: 'RES',
        criterionName: 'Nghiên cứu khoa học',
        kind: 'ADDED',
        sourceAchievementId: 'ach-c',
        title: 'Giải Nhất ICPC',
      }),
    ]);
  });

  it('merges server affected lines with client added lines for resubmission modal', () => {
    const merged = mergeServerResubmissionImpact({
      achievements: [
        { id: 'ach-a', title: 'Bảng điểm' },
        { id: 'ach-c', title: 'Bài báo Q1' },
      ],
      affectedAchievements: [
        {
          criterionCode: 'GPA',
          previousReviewStatus: 'NEEDS_SUPPLEMENT',
          sourceAchievementId: 'ach-a',
        },
      ],
      application: baseApplication,
      criteria: [
        { code: 'GPA', name: 'Điểm GPA' },
        { code: 'RES', name: 'Nghiên cứu khoa học' },
      ],
      draftSelections: [
        { criterionCode: 'GPA', achievementIds: ['ach-a'] },
        { criterionCode: 'ENG', achievementIds: ['ach-b'] },
        { criterionCode: 'RES', achievementIds: ['ach-c'] },
      ],
      explicitResubmitIds: [],
    });
    expect(invalidatedImpactLines(merged)).toHaveLength(1);
    expect(addedImpactLines(merged)).toEqual([
      expect.objectContaining({
        criterionCode: 'RES',
        criterionName: 'Nghiên cứu khoa học',
        sourceAchievementId: 'ach-c',
        title: 'Bài báo Q1',
      }),
    ]);
  });
});
