import { IsEnum } from 'class-validator';

import { type CycleStatus } from '../cycle-status';

export class UpdateCycleStatusDto {
  @IsEnum([
    'DRAFT',
    'SCHEDULED',
    'OPEN',
    'CLOSED',
    'UNDER_REVIEW',
    'RESULT_READY',
    'PUBLISHED',
    'CANCELLED',
  ])
  status!: CycleStatus;
}
