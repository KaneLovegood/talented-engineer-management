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
  @IsEnum(['ONLINE', 'PAPER'])
  submissionMethod?: 'ONLINE' | 'PAPER';
}
