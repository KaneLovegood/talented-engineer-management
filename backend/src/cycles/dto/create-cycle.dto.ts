import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCycleDto {
  @IsUUID('7')
  programId!: string;

  @IsUUID('7')
  scoringRuleSetVersionId!: string;

  @IsString()
  @MaxLength(200)
  name!: string;

  @Matches(/^\d{4}-\d{4}$/)
  academicYear!: string;

  @IsOptional()
  @IsEnum(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  type?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  eligibleUniversityYear!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sourceKstnYear?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetKstnYear?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quota?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minimumRequiredScore?: number;

  @IsOptional()
  @IsBoolean()
  allowPaperSubmission?: boolean;

  @IsDateString()
  applicationStartAt!: string;

  @IsDateString()
  applicationEndAt!: string;

  @IsDateString()
  reviewStartAt!: string;

  @IsDateString()
  reviewEndAt!: string;
}
