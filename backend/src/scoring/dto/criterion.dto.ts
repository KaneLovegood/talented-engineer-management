import { Type } from 'class-transformer';
import { ApiHideProperty } from '@nestjs/swagger';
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
  achievementTypeId?: string;
  @ApiHideProperty()
  publicationScope?: any;
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AchievementAttributeFieldDto)
  fields!: AchievementAttributeFieldDto[];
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
  @IsOptional() @IsString() @Matches(/^[A-Za-z][A-Za-z0-9_]*$/) @MaxLength(80) templateCode?:
    string | null;
  @IsOptional()
  @ValidateNested()
  @Type(() => CriterionInputDefinitionDto)
  inputDefinition?: CriterionInputDefinitionDto;
  @IsOptional() @ValidateNested() @Type(() => CriterionScoringDto) scoring?: CriterionScoringDto;

  // Legacy fields remain typed until the old rule-set endpoints are removed.
  @ApiHideProperty()
  categoryCode?: string;
  @ApiHideProperty()
  criterionTypeCode?: string;
  @ApiHideProperty()
  gpaConfig?: {
    scale: 4 | 10;
    minimumGpa: number;
    maximumGpa: number;
    gpaIncrement: number;
    baseScore: number;
    pointsPerIncrement: number;
  };
  @ApiHideProperty()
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
  professionalTrainingConfig?: {
    allowOnline: boolean;
    allowOffline: boolean;
    minimumDurationHours: number;
    baseBonusScore: number;
    additionalBonusDurationHours?: number;
    additionalBonusScore?: number;
  };
  @ApiHideProperty()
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
  fields?: AchievementAttributeFieldDto[];
  @ApiHideProperty()
  publicationScope?: any;
  @ApiHideProperty()
  name?: string;
  @ApiHideProperty()
  description?: string;
}
