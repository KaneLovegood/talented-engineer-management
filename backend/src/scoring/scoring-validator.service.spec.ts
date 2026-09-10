import { plainToInstance } from 'class-transformer';

import { CriterionDto } from './dto/criterion.dto';
import { ScoringValidatorService } from './scoring-validator.service';

describe('ScoringValidatorService', () => {
  it('accepts null optional values in numeric tiers', () => {
    const criterion = plainToInstance(CriterionDto, {
      maxScore: 145,
      fallbackScore: 0,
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
});
