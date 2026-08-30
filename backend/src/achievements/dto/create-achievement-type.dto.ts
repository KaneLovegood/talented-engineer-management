import { IsArray, IsOptional, IsString, IsEnum, IsBoolean, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class AchievementAttributeFieldDto {
  @IsString()
  key!: string;

  @IsString()
  label!: string;

  @IsEnum(['text', 'number', 'date', 'select', 'textarea'])
  type!: 'text' | 'number' | 'date' | 'select' | 'textarea';

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @IsOptional()
  @IsString()
  placeholder?: string;
}

export class CreateAchievementTypeDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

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
