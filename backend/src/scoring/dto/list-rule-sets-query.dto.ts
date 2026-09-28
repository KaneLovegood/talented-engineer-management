import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

import { RuleSetLifecycle } from '../scoring.types';

export class ListRuleSetsQueryDto {
  @IsOptional()
  @IsEnum(RuleSetLifecycle)
  lifecycle?: RuleSetLifecycle;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999)
  cohort?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  templateKind?: string;

  @IsOptional()
  @IsString()
  publicationScope?: string;
}
