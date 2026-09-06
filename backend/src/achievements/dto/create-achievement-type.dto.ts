import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class AttributeFieldValidationDto {
  @IsOptional()
  @IsNumber()
  min?: number;

  @IsOptional()
  @IsNumber()
  max?: number;

  @IsOptional()
  @IsNumber()
  step?: number;

  @IsOptional()
  @IsBoolean()
  integer?: boolean;

  @IsOptional()
  @IsNumber()
  minLength?: number;

  @IsOptional()
  @IsNumber()
  maxLength?: number;
}

export class AchievementAttributeFieldDto {
  @IsString()
  key!: string;

  @IsString()
  label!: string;

  @IsOptional()
  @IsString()
  mapsTo?: string;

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

  @IsOptional()
  @ValidateNested()
  @Type(() => AttributeFieldValidationDto)
  validation?: AttributeFieldValidationDto;
}

export class CreateAchievementTypeDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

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
