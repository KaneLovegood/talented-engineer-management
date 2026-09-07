import { ApiHideProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { AchievementAttributeFieldDto } from '../../achievements/dto/create-achievement-type.dto';
import { ScoringGroupDto } from './scoring-group.dto';

export class CriterionInputDefinitionDto {
  @ApiHideProperty()
  @IsOptional()
  achievementTypeId?: string;

  @ApiHideProperty()
  @IsOptional()
  publicationScope?: any;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AchievementAttributeFieldDto)
  fields!: AchievementAttributeFieldDto[];

  @IsOptional()
  @IsBoolean()
  allowMultipleEvidence?: boolean;
}

export class CriterionScoringDto {
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => ScoringGroupDto)
  groups!: ScoringGroupDto[];
}

export class CriterionDto {
  @IsOptional() @IsString() @Matches(/^[A-Za-z][A-Za-z0-9_]*$/) @MaxLength(80) code?: string;
  @IsString() @MaxLength(200) name!: string;
  @IsString() @MaxLength(1000) description!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) maxScore!: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) weight?: number;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 4 }) @Min(0) fallbackScore!: number;
  @IsOptional() @IsBoolean() isMandatory?: boolean;
  @IsOptional() @IsBoolean() allowMultipleEvidence?: boolean;
  @IsOptional() @IsString() @Matches(/^[A-Za-z][A-Za-z0-9_]*$/) @MaxLength(80) templateCode?:
    string | null;
  @IsOptional()
  @ValidateNested()
  @Type(() => CriterionInputDefinitionDto)
  inputDefinition?: CriterionInputDefinitionDto;
  @IsOptional() @ValidateNested() @Type(() => CriterionScoringDto) scoring?: CriterionScoringDto;

  // Legacy fields remain typed until the old rule-set endpoints are removed.
  @ApiHideProperty()
  @IsOptional()
  categoryCode?: string;

  @ApiHideProperty()
  @IsOptional()
  criterionTypeCode?: string;

  @ApiHideProperty()
  @IsOptional()
  gpaConfig?: {
    scale: 4 | 10;
    minimumGpa: number;
    maximumGpa: number;
    gpaIncrement: number;
    baseScore: number;
    pointsPerIncrement: number;
  };

  @ApiHideProperty()
  @IsOptional()
  creditConfig?: {
    minimumPassedCredits: number;
    baseBonusScore: number;
    bonusCreditThreshold?: number;
    additionalBonusScore?: number;
    allowFailedCredits: boolean;
    allowedFailedCredits?: number;
    penaltyPerFailedCredit?: number;
  };

  @ApiHideProperty()
  @IsOptional()
  professionalTrainingConfig?: {
    allowOnline: boolean;
    allowOffline: boolean;
    minimumDurationHours: number;
    baseBonusScore: number;
    additionalBonusDurationHours?: number;
    additionalBonusScore?: number;
  };

  @ApiHideProperty()
  @IsOptional()
  @IsArray()
  rules: Array<{
    ruleType: 'NUMERIC_RANGE' | 'CATEGORY_MATCH' | 'EXACT_VALUE';
    metricCode: string;
    minValue?: number;
    minInclusive?: boolean;
    maxValue?: number;
    maxInclusive?: boolean;
    categoryValue?: string;
    convertedScore: number;
  }> = [];
}

export class UpdateCriterionDefinitionDto {
  @ApiHideProperty()
  @IsOptional()
  fields?: AchievementAttributeFieldDto[];

  @ApiHideProperty()
  @IsOptional()
  publicationScope?: any;

  @ApiHideProperty()
  @IsOptional()
  name?: string;

  @ApiHideProperty()
  @IsOptional()
  description?: string;
}
