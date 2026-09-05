import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import { AchievementAttributeFieldDto } from '../../achievements/dto/create-achievement-type.dto';
import { PublicationScope } from '../schemas/scoring-set.schema';
import { ScoringRuleDto } from './scoring-rule.dto';

export class GpaIncrementConfigDto {
  @Type(() => Number)
  @IsIn([4, 10])
  scale!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  minimumGpa!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  maximumGpa!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  gpaIncrement!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  baseScore!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  pointsPerIncrement!: number;
}

export class CreditRegulationConfigDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  minimumPassedCredits!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  baseBonusScore!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  bonusCreditThreshold?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  additionalBonusScore?: number;

  @IsBoolean()
  allowFailedCredits!: boolean;

  @ValidateIf((config: CreditRegulationConfigDto) => config.allowFailedCredits)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  allowedFailedCredits?: number;

  @ValidateIf((config: CreditRegulationConfigDto) => config.allowFailedCredits)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  penaltyPerFailedCredit?: number;
}

export class ProfessionalTrainingConfigDto {
  @IsBoolean()
  allowOnline!: boolean;

  @IsBoolean()
  allowOffline!: boolean;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  minimumDurationHours!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  baseBonusScore!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  additionalBonusDurationHours?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  additionalBonusScore?: number;
}

export class CriterionInputDefinitionDto {
  @IsOptional()
  @IsString()
  achievementTypeId?: string;

  @IsOptional()
  @IsIn(Object.values(PublicationScope))
  publicationScope?: PublicationScope;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AchievementAttributeFieldDto)
  fields!: AchievementAttributeFieldDto[];
}

export class UpdateCriterionDefinitionDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn(Object.values(PublicationScope))
  publicationScope?: PublicationScope;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AchievementAttributeFieldDto)
  fields?: AchievementAttributeFieldDto[];
}

export class CriterionDto {
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]*$/)
  @MaxLength(80)
  categoryCode?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]*$/)
  @MaxLength(80)
  criterionTypeCode?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]*$/)
  @MaxLength(80)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsString()
  @MaxLength(1000)
  description!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  maxScore!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  weight?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => GpaIncrementConfigDto)
  gpaConfig?: GpaIncrementConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreditRegulationConfigDto)
  creditConfig?: CreditRegulationConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ProfessionalTrainingConfigDto)
  professionalTrainingConfig?: ProfessionalTrainingConfigDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => CriterionInputDefinitionDto)
  inputDefinition?: CriterionInputDefinitionDto;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  fallbackScore!: number;

  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ScoringRuleDto)
  rules!: ScoringRuleDto[];
}
