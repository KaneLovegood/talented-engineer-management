import { IsEnum, IsOptional, IsUUID } from 'class-validator';

import { CYCLE_STATUSES, type CycleStatus } from '../cycle-status';

export class ListCyclesQueryDto {
  @IsOptional()
  @IsUUID('7')
  programId?: string;

  @IsOptional()
  @IsEnum(CYCLE_STATUSES)
  status?: CycleStatus;

  @IsOptional()
  @IsEnum(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  type?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
}
