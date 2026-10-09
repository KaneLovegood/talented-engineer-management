import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { ApplicationCriterionSelectionDto } from '../../achievements/dto/save-application-draft.dto';
import { ApplicationFormDto } from './application-form.dto';

export class RecordPaperApplicationDto {
  @IsString()
  @MaxLength(30)
  studentCode!: string;

  @ValidateNested()
  @Type(() => ApplicationFormDto)
  applicationForm!: ApplicationFormDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ApplicationCriterionSelectionDto)
  selections?: ApplicationCriterionSelectionDto[];

  @IsOptional()
  @IsUUID('7')
  paperFormAttachmentId?: string;

  /**
   * Canonical alias for paperFormAttachmentId, matching schema paperFormFileId.
   * Keep paperFormAttachmentId; readers should accept `paperFormFileId ?? paperFormAttachmentId`.
   */
  @IsOptional()
  @IsUUID('7')
  paperFormFileId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}

export class ConfirmPaperApplicationDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => ApplicationFormDto)
  applicationForm?: ApplicationFormDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ApplicationCriterionSelectionDto)
  selections?: ApplicationCriterionSelectionDto[];

  @IsOptional()
  @IsUUID('7')
  paperFormAttachmentId?: string;

  /**
   * Canonical alias for paperFormAttachmentId, matching schema paperFormFileId.
   * Keep paperFormAttachmentId; readers should accept `paperFormFileId ?? paperFormAttachmentId`.
   */
  @IsOptional()
  @IsUUID('7')
  paperFormFileId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
