import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ApplicationCriterionSelectionDto {
  @IsString()
  @MaxLength(80)
  criterionCode!: string;

  @IsArray()
  @ArrayMaxSize(1, { message: 'Mỗi tiêu chí chỉ được khai báo tối đa 1 thành tích.' })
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

  /**
   * Chống tab cũ ghi đè bản nháp mới. Khi có giá trị mà khác `draftRevision`
   * hiện tại, server trả 409 APPLICATION_SUBMISSION_CHANGED để client tải lại.
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  expectedDraftRevision?: number;
}
