import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

import { CYCLE_STATUSES, type CycleStatus } from '../cycle-status';

export const CYCLE_TYPE_FILTERS = [
  'ADMISSION',
  'PROMOTION',
  'COMPLETION',
  'SUPPLEMENTARY_RECRUITMENT',
] as const;

export class ListCyclesQueryDto {
  @IsOptional()
  @IsUUID('7')
  programId?: string;

  /** @deprecated Use `entryCohortCode` instead. Kept for backward compatibility. */
  @IsOptional()
  @IsString()
  cohort?: string;

  /**
   * Canonical filter for the program entry cohort code (e.g. `K18`).
   * Alias of legacy `cohort`; resolved against `programs.entryCohortCode`.
   */
  @IsOptional()
  @IsString()
  entryCohortCode?: string;

  /**
   * Canonical filter for the cycle academic year (e.g. `2024-2025`).
   * Resolved against `program_cycles.academicYear`.
   */
  @IsOptional()
  @IsString()
  academicYear?: string;

  @IsOptional()
  @IsEnum(CYCLE_STATUSES)
  status?: CycleStatus;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  intakePaused?: boolean;

  @IsOptional()
  @IsEnum(CYCLE_TYPE_FILTERS)
  type?: (typeof CYCLE_TYPE_FILTERS)[number];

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
