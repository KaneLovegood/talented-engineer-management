import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';

export class ApplicationCriterionSelectionDto {
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]*$/)
  criterionCode!: string;

  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('7', { each: true })
  achievementIds!: string[];
}

export class ApplicationCriterionEntryDto {
  @IsOptional()
  @IsUUID('7')
  id?: string;

  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]*$/)
  criterionCode!: string;

  @IsOptional()
  @IsUUID('7')
  sourceAchievementId?: string;

  @IsObject()
  attributes!: Record<string, unknown>;

  @IsArray()
  @ArrayMaxSize(5)
  @IsUUID('7', { each: true })
  fileIds!: string[];
}

export class SaveApplicationDraftDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ApplicationCriterionSelectionDto)
  selections?: ApplicationCriterionSelectionDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ApplicationCriterionEntryDto)
  entries?: ApplicationCriterionEntryDto[];

  @IsOptional()
  @IsObject()
  applicationForm?: Record<string, unknown>;

  @IsOptional()
  @IsEnum(['ONLINE', 'PAPER'])
  submissionMethod?: 'ONLINE' | 'PAPER';
}
