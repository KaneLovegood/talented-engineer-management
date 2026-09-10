import { IsEnum, IsOptional, IsUUID } from 'class-validator';

import { type CycleStatus } from '../cycle-status';

export class ListCyclesQueryDto {
  @IsOptional()
  @IsUUID('7')
  programId?: string;

  @IsOptional()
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
  status?: CycleStatus;

  @IsOptional()
  @IsEnum(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  type?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
}
