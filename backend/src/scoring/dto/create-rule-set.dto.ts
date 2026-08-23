import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { PublicationScope } from '../schemas/scoring-rule-set.schema';

export class CreateRuleSetDto {
  @IsString()
  @Matches(/^K\d+$/, {
    message: 'Khóa áp dụng phải có dạng K theo sau bởi chữ số, ví dụ K18.',
  })
  @MaxLength(100)
  programId!: string;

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
