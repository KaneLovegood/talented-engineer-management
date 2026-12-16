import { plainToInstance } from 'class-transformer';

import { CriterionDto } from '../../../src/scoring/dto/criterion.dto';
import { ScoringValidatorService } from '../../../src/scoring/scoring-validator.service';

describe('ScoringValidatorService', () => {
  it('accepts null optional values in numeric tiers', () => {
    const criterion = plainToInstance(CriterionDto, {
      maxScore: 145,
      inputDefinition: {
        fields: [{ key: 'SO_TIN_CHI', label: 'Số tín chỉ', type: 'number' }],
      },
      scoring: {
        groups: [
          {
            id: 'credits',
            method: 'TIERS',
            fieldKey: 'SO_TIN_CHI',
            tiers: [
              { min: 38, max: 45, maxInclusive: false, optionValue: null, score: 10 },
              { min: 45, max: null, minInclusive: true, optionValue: null, score: 15 },
            ],
          },
        ],
      },
    });

    expect(new ScoringValidatorService().findIssues(criterion)).toEqual([]);
  });

  it('accepts closed singleton numeric ranges (e.g., VSTEP 4-4, 5-5, 6-6) and rejects open empty singletons', () => {
    const validMatrixCriterion = plainToInstance(CriterionDto, {
      maxScore: 2,
      inputDefinition: {
        fields: [
          { key: 'CERTIFICATE_TYPE', label: 'Loại chứng chỉ', type: 'select', options: ['VSTEP'] },
          { key: 'CERTIFICATE_SCORE', label: 'Bậc VSTEP', type: 'number' },
        ],
      },
      scoring: {
        groups: [
          {
            id: 'language',
            method: 'MATRIX',
            fieldKey: 'CERTIFICATE_TYPE',
            secondaryFieldKey: 'CERTIFICATE_SCORE',
            matrix: [
              { row: { optionValue: 'VSTEP' }, column: { min: 4, max: 4 }, score: 1 },
              { row: { optionValue: 'VSTEP' }, column: { min: 5, max: 5 }, score: 1.5 },
              { row: { optionValue: 'VSTEP' }, column: { min: 6, max: 6 }, score: 2 },
            ],
          },
        ],
      },
    });
    expect(new ScoringValidatorService().findIssues(validMatrixCriterion)).toEqual([]);

    const emptySingletonCriterion = plainToInstance(CriterionDto, {
      maxScore: 2,
      inputDefinition: {
        fields: [{ key: 'LEVEL', label: 'Bậc', type: 'number' }],
      },
      scoring: {
        groups: [
          {
            id: 'level',
            method: 'TIERS',
            fieldKey: 'LEVEL',
            tiers: [{ min: 4, max: 4, maxInclusive: false, score: 1 }],
          },
        ],
      },
    });
    expect(
      new ScoringValidatorService().findIssues(emptySingletonCriterion).length,
    ).toBeGreaterThan(0);
  });
});
