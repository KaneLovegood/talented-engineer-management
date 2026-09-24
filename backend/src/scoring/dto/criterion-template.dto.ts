import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { AchievementAttributeFieldDto } from '../../achievements/dto/create-achievement-type.dto';
import { PublicationScope } from '../schemas/scoring-set.schema';
import { CriterionFormLayoutDto } from './criterion.dto';
import { ScoringGroupDto } from './scoring-group.dto';

export class CriterionTemplateScoringDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScoringGroupDto)
  groups!: ScoringGroupDto[];
}

export class CriterionTemplateDto {
  @IsOptional() @IsString() @Matches(/^[A-Za-z][A-Za-z0-9_]*$/) @MaxLength(80) code?: string;
  @IsString() @MaxLength(200) name!: string;
  @IsString() @MaxLength(1000) description!: string;
  @IsOptional()
  @IsEnum(['ACADEMIC', 'PERSONAL_ACHIEVEMENT', 'OTHER'])
  category?: 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER';
  @IsOptional() @IsBoolean() isSystem?: boolean;
  @IsOptional() @IsEnum(PublicationScope) publicationScope?: PublicationScope;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) maxScore!: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) weight?: number;
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  fallbackScore?: number;
  @IsOptional() @IsBoolean() isMandatory?: boolean;
  @IsOptional() @IsBoolean() allowMultipleEvidence?: boolean;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AchievementAttributeFieldDto)
  inputSchema!: AchievementAttributeFieldDto[];
  @ValidateNested() @Type(() => CriterionTemplateScoringDto) scoring!: CriterionTemplateScoringDto;
  @IsOptional()
  @ValidateNested()
  @Type(() => CriterionFormLayoutDto)
  formLayout?: CriterionFormLayoutDto | null;
}
