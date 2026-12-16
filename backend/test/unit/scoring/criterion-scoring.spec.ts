import {
  scoreAchievement,
  scoreCriterion,
  theoreticalMaxScore,
} from '../../../src/scoring/criterion-scoring';

const criterion = {
  _id: 'criterion-1',
  code: 'CREDIT_REGULATION',
  name: 'Credit regulation',
  inputSchema: [
    { key: 'PASSED', label: 'Passed credits', type: 'number' as const },
    { key: 'FAILED', label: 'Failed credits', type: 'number' as const },
  ],
  maxScore: 2,
  scoring: {
    groups: [
      {
        id: 'passed',
        method: 'TIERS' as const,
        fieldKey: 'PASSED',
        tiers: [{ min: 60, score: 2 }],
      },
      {
        id: 'failed',
        method: 'TIERS' as const,
        fieldKey: 'FAILED',
        tiers: [
          { min: 0, max: 1, maxInclusive: false, score: 0 },
          { min: 1, score: -5 },
        ],
        disqualifyIfUnmatched: true,
      },
    ],
  },
  weight: 2,
};

describe('criterion scoring', () => {
  it('clamps a negative tier total before applying weight', () => {
    expect(
      scoreAchievement(criterion, {
        achievementSnapshot: { attributes: { PASSED: 60, FAILED: 5 } },
      }),
    ).toMatchObject({ raw: 0 });
    expect(
      scoreCriterion(criterion, [
        {
          sourceAchievementId: 'achievement-1',
          achievementSnapshot: { attributes: { PASSED: 60, FAILED: 5 } },
        },
      ]),
    ).toMatchObject({ rawScore: 0, score: 0 });
  });

  it('disqualifies an unmatched required group', () => {
    expect(
      scoreAchievement(criterion, {
        achievementSnapshot: { attributes: { PASSED: 60, FAILED: -1 } },
      }),
    ).toMatchObject({ disqualified: true, raw: 0 });
  });

  it('derives the capped linear maximum', () => {
    expect(
      theoreticalMaxScore({
        inputSchema: [{ key: 'GPA', label: 'GPA', type: 'number', validation: { max: 4 } }],
        scoring: {
          groups: [
            {
              id: 'gpa',
              method: 'LINEAR',
              fieldKey: 'GPA',
              linear: { threshold: 3.2, baseScore: 1, unitSize: 0.1, pointsPerUnit: 0.25, cap: 4 },
            },
          ],
        },
      }),
    ).toBe(4);
  });

  it('derives uncapped linear maximum when cap is null or undefined (e.g. GPA 50 base + step 0.01 + max 4.0 = 130)', () => {
    expect(
      theoreticalMaxScore({
        inputSchema: [{ key: 'GPA', label: 'GPA', type: 'number', validation: { max: 4 } }],
        scoring: {
          groups: [
            {
              id: 'gpa',
              method: 'LINEAR',
              fieldKey: 'GPA',
              linear: {
                threshold: 3.2,
                baseScore: 50,
                unitSize: 0.01,
                pointsPerUnit: 1,
                cap: null as unknown as undefined,
              },
            },
          ],
        },
      }),
    ).toBe(130);
  });

  it('correctly sums multi-field rules: GPA (130) + Credits (15) = 145', () => {
    expect(
      theoreticalMaxScore({
        inputSchema: [
          { key: 'GPA', label: 'GPA', type: 'number', validation: { min: 0, max: 4 } },
          { key: 'CREDITS', label: 'Số tín chỉ', type: 'number' },
        ],
        scoring: {
          groups: [
            {
              id: 'gpa',
              method: 'LINEAR',
              fieldKey: 'GPA',
              linear: {
                threshold: 3.2,
                baseScore: 50,
                unitSize: 0.01,
                pointsPerUnit: 1,
                cap: null as unknown as undefined,
              },
            },
            {
              id: 'credits',
              method: 'TIERS',
              fieldKey: 'CREDITS',
              tiers: [{ min: 38, max: 45, maxInclusive: false, score: 15 }],
            },
          ],
        },
      }),
    ).toBe(145);
  });

  it('derives linear maximum and evaluation with bonus score', () => {
    const linearCriterion = {
      _id: 'criterion-linear',
      code: 'GPA_SCORING',
      name: 'GPA Scoring',
      inputSchema: [
        { key: 'GPA', label: 'GPA', type: 'number' as const, validation: { max: 4.0 } },
      ],
      maxScore: 10,
      scoring: {
        groups: [
          {
            id: 'gpa',
            method: 'LINEAR' as const,
            fieldKey: 'GPA',
            linear: {
              threshold: 3.2,
              baseScore: 1,
              unitSize: 0.1,
              pointsPerUnit: 0.25,
              bonusThreshold: 3.6,
              bonusScore: 2,
            },
          },
        ],
      },
      weight: 1,
    };

    // 3.2 -> baseScore = 1 (no bonus)
    expect(
      scoreAchievement(linearCriterion, {
        achievementSnapshot: { attributes: { GPA: 3.2 } },
      }),
    ).toMatchObject({ raw: 1 });

    // 3.6 -> baseScore + 4 * 0.25 + bonus(2) = 1 + 1 + 2 = 4
    expect(
      scoreAchievement(linearCriterion, {
        achievementSnapshot: { attributes: { GPA: 3.6 } },
      }),
    ).toMatchObject({ raw: 4 });

    // theoreticalMaxScore for max 4.0 -> baseScore(1) + 8 * 0.25(2) + bonus(2) = 5
    expect(theoreticalMaxScore(linearCriterion)).toBe(5);
  });

  it('correctly matches tiers with null min or null max (as persisted in MongoDB)', () => {
    const mongoTiersCriterion = {
      _id: 'criterion-credits',
      code: 'CREDITS_AND_CONDUCT',
      name: 'Credits and Conduct',
      inputSchema: [
        { key: 'QUY_TAC_1', label: 'Tổng số tín chỉ', type: 'number' as const },
        { key: 'QUY_TAC_2', label: 'Số tín chỉ không đạt', type: 'number' as const },
      ],
      maxScore: 20,
      scoring: {
        groups: [
          {
            id: 'grp_credits',
            method: 'TIERS' as const,
            fieldKey: 'QUY_TAC_1',
            tiers: [
              { min: 38, minInclusive: true, max: null as any, maxInclusive: false, score: 10 },
            ],
          },
          {
            id: 'grp_failed',
            method: 'TIERS' as const,
            fieldKey: 'QUY_TAC_2',
            tiers: [
              { min: null as any, minInclusive: false, max: 0, maxInclusive: true, score: 10 },
            ],
          },
        ],
      },
      weight: 1,
    };

    expect(
      scoreAchievement(mongoTiersCriterion, {
        achievementSnapshot: { attributes: { QUY_TAC_1: 38, QUY_TAC_2: 0 } },
      }),
    ).toMatchObject({ raw: 20, disqualified: false, fellBack: false });

    expect(
      scoreCriterion(mongoTiersCriterion, [
        {
          sourceAchievementId: 'ach-1',
          achievementSnapshot: { attributes: { QUY_TAC_1: 38, QUY_TAC_2: 0 } },
        },
      ]),
    ).toMatchObject({ rawScore: 20, score: 20 });
  });

  it('prefers non-disqualified matched evidence over disqualified or fallback when tied at 0 raw score', () => {
    const result = scoreCriterion(criterion, [
      {
        sourceAchievementId: 'ach-disqualified-earlier',
        createdAt: '2026-08-01T08:00:00.000Z',
        achievementSnapshot: { attributes: { PASSED: 60, FAILED: -1 } },
      },
      {
        sourceAchievementId: 'ach-valid-zero-later',
        createdAt: '2026-08-01T09:00:00.000Z',
        achievementSnapshot: { attributes: { PASSED: 0, FAILED: 0 } },
      },
    ]);

    expect(result).toMatchObject({
      sourceAchievementId: 'ach-valid-zero-later',
      rawScore: 0,
      score: 0,
      disqualified: false,
      fellBack: false,
    });
  });

  it('breaks ties among valid evidences with identical raw scores by earliest createdAt', () => {
    const result = scoreCriterion(criterion, [
      {
        sourceAchievementId: 'ach-later',
        createdAt: '2026-08-01T09:00:00.000Z',
        achievementSnapshot: { attributes: { PASSED: 60, FAILED: 0 } },
      },
      {
        sourceAchievementId: 'ach-earlier',
        createdAt: '2026-08-01T08:00:00.000Z',
        achievementSnapshot: { attributes: { PASSED: 60, FAILED: 0 } },
      },
    ]);

    expect(result).toMatchObject({
      sourceAchievementId: 'ach-earlier',
      rawScore: 2,
      score: 4,
      disqualified: false,
    });
  });
});
