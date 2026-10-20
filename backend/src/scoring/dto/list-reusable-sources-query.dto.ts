import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

import { REUSABLE_SOURCE_KINDS } from '../scoring.types';

export class ListReusableSourcesQueryDto {
  @IsEnum(REUSABLE_SOURCE_KINDS)
  kind!: (typeof REUSABLE_SOURCE_KINDS)[number];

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
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsUUID('7')
  excludeRuleSetId?: string;
}
