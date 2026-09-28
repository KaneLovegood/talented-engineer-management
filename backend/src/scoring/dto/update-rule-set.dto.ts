import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PublicationScope } from '../schemas/scoring-set.schema';

export class UpdateRuleSetDto {
  /** Lets an unclassified legacy rule set be assigned a review-cycle kind. */
  @IsOptional()
  @IsIn(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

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
