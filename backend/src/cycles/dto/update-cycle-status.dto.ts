import { IsDateString, IsEnum, IsOptional } from 'class-validator';

import { CYCLE_STATUSES, type CycleStatus } from '../cycle-status';

export class UpdateCycleStatusDto {
  @IsEnum(CYCLE_STATUSES)
  status!: CycleStatus;

  @IsOptional()
  @IsDateString()
  applicationEndAt?: string;

  @IsOptional()
  @IsDateString()
  reviewEndAt?: string;
}
