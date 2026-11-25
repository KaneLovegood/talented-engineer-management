import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

import { PublicationScope } from '../schemas/scoring-set.schema';

export class CreateRuleSetDto {
  /** Which kind of review cycle this rule set may be selected for. */
  @IsIn(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  templateKind!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @IsString()
  @Matches(/^K\d+$/, {
    message: 'Khóa áp dụng phải có dạng K theo sau bởi chữ số, ví dụ K18.',
  })
  @MaxLength(100)
  entryCohortCode!: string;

  @IsString()
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  authorName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  authorRole?: string;

  @IsOptional()
  @IsEnum(PublicationScope)
  publicationScope?: PublicationScope;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  managingDepartment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  majorName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  majorCode?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  reuseCriterionIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  allowedCoordinatorIds?: string[];

  @IsOptional()
  @IsUUID('7')
  sourceRuleSetId?: string;

  @IsOptional()
  @IsUUID('7')
  libraryTemplateId?: string;

  /** @deprecated Legacy clients are rejected before any collection is read. */
  @IsOptional()
  @IsString()
  systemCriteriaProfileId?: string;

  /** @deprecated Legacy clients are rejected before any collection is read. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  systemCriterionCodes?: string[];
}
