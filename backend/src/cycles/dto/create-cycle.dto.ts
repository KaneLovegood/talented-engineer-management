import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCycleDto {
  @IsOptional()
  @IsUUID('7')
  sourceCycleId?: string;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('7', { each: true })
  rosterEnrollmentIds?: string[];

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
  @IsEnum(['ADMISSION', 'PROMOTION', 'COMPLETION', 'SUPPLEMENTARY_RECRUITMENT'])
  type?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'SUPPLEMENTARY_RECRUITMENT';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  /** Informational, admission cycles only. Ignored for promotion/completion. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  eligibleUniversityYear?: number;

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

  @IsOptional()
  @IsObject()
  applicationFormTemplate?: Record<string, unknown>;

  @IsDateString()
  applicationStartAt!: string;

  @IsDateString()
  applicationEndAt!: string;

  @IsOptional()
  @IsDateString()
  reviewStartAt?: string;

  @IsOptional()
  @IsDateString()
  reviewEndAt?: string;
}
