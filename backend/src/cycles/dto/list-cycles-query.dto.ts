import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

import { CYCLE_STATUSES, type CycleStatus } from '../cycle-status';

export class ListCyclesQueryDto {
  @IsOptional()
  @IsUUID('7')
  programId?: string;

  @IsOptional()
  @IsString()
  cohort?: string;

  @IsOptional()
  @IsEnum(CYCLE_STATUSES)
  status?: CycleStatus;

  @IsOptional()
  @IsEnum(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  type?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsString()
  q?: string;
}
