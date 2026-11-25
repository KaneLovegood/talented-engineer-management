import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { PublicationScope } from '../schemas/scoring-set.schema';

export class UpdateRuleSetDto {
  /** Lets an unclassified legacy rule set or a v1 DRAFT rule set update its review-cycle kind. */
  @IsOptional()
  @IsIn(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @IsOptional()
  @IsString()
  @Matches(/^K\d+$/, {
    message: 'Khóa áp dụng phải có dạng K theo sau bởi chữ số, ví dụ K18.',
  })
  @MaxLength(100)
  entryCohortCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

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
  allowedCoordinatorIds?: string[];
}
