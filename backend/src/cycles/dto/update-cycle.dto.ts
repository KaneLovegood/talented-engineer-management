import { PartialType } from '@nestjs/mapped-types';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

import { CYCLE_STATUSES, type CycleStatus } from '../cycle-status';
import { CreateCycleDto } from './create-cycle.dto';

/**
 * Cycle type enum mirrors `program-cycle.schema.ts`:
 * `ADMISSION | PROMOTION | COMPLETION | SUPPLEMENTARY_RECRUITMENT`.
 * `type` itself is inherited from `CreateCycleDto` via `PartialType`
 * (so `SUPPLEMENTARY_RECRUITMENT` is accepted here as well).
 */
export class UpdateCycleDto extends PartialType(CreateCycleDto) {
  @IsOptional()
  @IsEnum(CYCLE_STATUSES)
  status?: CycleStatus;

  @IsOptional()
  @IsUUID('7')
  currentScoringRuleSetVersionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  replacementReason?: string;
}
