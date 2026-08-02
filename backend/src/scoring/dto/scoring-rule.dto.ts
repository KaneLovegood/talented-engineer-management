import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import { RULE_TYPES, type RuleType } from '../scoring.types';

export class ScoringRuleDto {
  @IsIn(RULE_TYPES)
  ruleType!: RuleType;

  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]*$/)
  @MaxLength(80)
  metricCode!: string;

  @ValidateIf((rule: ScoringRuleDto) => rule.ruleType === 'NUMERIC_RANGE')
  @Type(() => Number)
  @IsNumber()
  minValue?: number;

  @ValidateIf((rule: ScoringRuleDto) => rule.ruleType === 'NUMERIC_RANGE')
  @IsBoolean()
  minInclusive?: boolean;

  @ValidateIf((rule: ScoringRuleDto) => rule.ruleType === 'NUMERIC_RANGE')
  @Type(() => Number)
  @IsNumber()
  maxValue?: number;

  @ValidateIf((rule: ScoringRuleDto) => rule.ruleType === 'NUMERIC_RANGE')
  @IsBoolean()
  maxInclusive?: boolean;

  @ValidateIf((rule: ScoringRuleDto) => rule.ruleType !== 'NUMERIC_RANGE')
  @IsString()
  @MaxLength(200)
  categoryValue?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  convertedScore!: number;
}
