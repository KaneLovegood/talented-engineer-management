import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import { PublicationScope } from '../schemas/scoring-rule-set.schema';

export class UpdateRuleSetDto {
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
}
