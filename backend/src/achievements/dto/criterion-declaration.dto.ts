import { OmitType } from '@nestjs/mapped-types';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsObject,
  IsOptional,
  IsUUID,
} from 'class-validator';

import { CreateAchievementDto } from './create-achievement.dto';

export class CheckCriterionCompatibilityDto {
  @IsUUID('7')
  sourceAchievementId!: string;
}

export class CreateCriterionDeclarationDto extends OmitType(CreateAchievementDto, [
  'achievementTypeId',
] as const) {
  @IsOptional()
  @IsUUID('7')
  sourceAchievementId?: string;

  @IsUUID('7')
  expectedCriteriaVersionId!: string;

  @IsOptional()
  @IsBoolean()
  saveToWarehouse?: boolean;

  @IsOptional()
  @IsBoolean()
  replaceSourceInWarehouse?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  fileIds?: string[];

  @IsOptional()
  @IsObject()
  fileBindings?: Record<string, string[]>;
}
