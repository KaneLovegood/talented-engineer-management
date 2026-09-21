import { IsEnum } from 'class-validator';

import { CYCLE_STATUSES, type CycleStatus } from '../cycle-status';

export class UpdateCycleStatusDto {
  @IsEnum(CYCLE_STATUSES)
  status!: CycleStatus;
}
