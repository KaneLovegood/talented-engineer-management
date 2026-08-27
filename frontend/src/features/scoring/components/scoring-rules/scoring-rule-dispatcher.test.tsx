import { describe, expect, it } from 'vitest';

import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { getMetricDraft, getMetricKind } from './scoring-rule-dispatcher';

function criterion(
  overrides: Partial<EvaluationCriterion> = {},
): EvaluationCriterion {
  return {
    id: 'criterion-1',
    versionId: 'version-1',
    categoryCode: 'ACADEMIC',
    criterionTypeCode: null,
    code: 'LEGACY',
    name: 'Legacy criterion',
    description: '',
    maxScore: 10,
    weight: 1,
    fallbackScore: 0,
    isMandatory: false,
    gpaConfig: null,
    creditConfig: null,
    professionalTrainingConfig: null,
    rules: [],
    createdAt: '2026-08-27T00:00:00.000Z',
    updatedAt: '2026-08-27T00:00:00.000Z',
    ...overrides,
  };
}

describe('scoring rule dispatcher', () => {
  it('detects specialized and legacy metric kinds', () => {
    expect(getMetricKind(criterion({ criterionTypeCode: 'GPA' }))).toBe('GPA');
    expect(
      getMetricKind(
        criterion({
          rules: [
            {
              id: 'rule-1',
              ruleType: 'CATEGORY_MATCH',
              metricCode: 'LANGUAGE_CERTIFICATE_LEVEL',
              minValue: null,
              minInclusive: null,
              maxValue: null,
              maxInclusive: null,
              categoryValue: 'IELTS|6.5',
              convertedScore: 5,
            },
          ],
        }),
      ),
    ).toBe('FOREIGN_LANGUAGE');
    expect(getMetricKind(criterion())).toBe('STANDARD');
  });

  it('creates an editable draft without sharing nested criterion data', () => {
    const source = criterion({
      criterionTypeCode: 'CREDIT_REGULATION',
      creditConfig: {
        minimumPassedCredits: 30,
        baseBonusScore: 2,
        allowFailedCredits: false,
      },
    });

    const draft = getMetricDraft(source);

    expect(draft.kind).toBe('CREDIT_REGULATION');
    expect(draft.value.creditConfig).toEqual(source.creditConfig);
    expect(draft.value.creditConfig).not.toBe(source.creditConfig);
  });
});
