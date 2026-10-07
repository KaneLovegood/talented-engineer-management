import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class ApplicationCriterionSelectionDto {
  @IsString()
  @MaxLength(80)
  criterionCode!: string;

  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('7', { each: true })
  achievementIds!: string[];
}

export class SaveApplicationDraftDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ApplicationCriterionSelectionDto)
  selections!: ApplicationCriterionSelectionDto[];

  @IsOptional()
  @IsObject()
  applicationForm?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  studyPlan?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  applicationPdfFileId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  currentStepId?: string;

  @IsOptional()
  @IsEnum(['ONLINE', 'PAPER'])
  submissionMethod?: 'ONLINE' | 'PAPER';
}
