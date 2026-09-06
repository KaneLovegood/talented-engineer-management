import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

export class ManualFieldScoreDto {
  @IsString()
  fieldKey!: string;

  @IsNumber()
  score!: number;

  @IsOptional()
  @IsString()
  comment?: string;
}

export class ReviewApplicationAchievementDto {
  @IsIn(['PENDING', 'APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'])
  status!: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';

  @IsOptional()
  @IsString()
  comment?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ManualFieldScoreDto)
  manualScores?: ManualFieldScoreDto[];
}
