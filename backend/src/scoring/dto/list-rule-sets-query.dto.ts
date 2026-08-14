import { IsEnum, IsOptional } from 'class-validator';

import { RuleSetLifecycle } from '../scoring.types';

export class ListRuleSetsQueryDto {
  @IsOptional()
  @IsEnum(RuleSetLifecycle)
  lifecycle?: RuleSetLifecycle;
}
