import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

import { CreateCycleDto } from './create-cycle.dto';

export class UpdateCycleDto extends PartialType(CreateCycleDto) {
  @IsOptional()
  @IsUUID('7')
  currentScoringRuleSetVersionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  replacementReason?: string;

  @IsOptional()
  @IsBoolean()
  confirmApplicationReset?: boolean;
}
