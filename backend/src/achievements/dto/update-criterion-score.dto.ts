import { IsBoolean, IsNumber, IsOptional, Min } from 'class-validator';

export class UpdateCriterionScoreDto {
  @IsBoolean()
  isAutoScored!: boolean;

  @IsOptional()
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0)
  score?: number;
}
