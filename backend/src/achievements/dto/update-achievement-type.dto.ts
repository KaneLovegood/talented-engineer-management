import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsOptional, IsString, ValidateNested } from 'class-validator';

import { AchievementAttributeFieldDto } from './create-achievement-type.dto';

export class UpdateAchievementTypeDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(['STANDARD', 'LANGUAGE_CERTIFICATE', 'PORTFOLIO', 'COMPETITION'])
  @IsOptional()
  configurationType?: 'STANDARD' | 'LANGUAGE_CERTIFICATE' | 'PORTFOLIO' | 'COMPETITION';

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  classificationAliases?: string[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AchievementAttributeFieldDto)
  @IsOptional()
  attributesSchema?: AchievementAttributeFieldDto[];
}
