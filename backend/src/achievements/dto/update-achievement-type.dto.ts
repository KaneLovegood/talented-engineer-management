import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AchievementAttributeFieldDto } from './create-achievement-type.dto';

export class UpdateAchievementTypeDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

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
