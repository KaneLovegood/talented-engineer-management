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

  @IsOptional()
  @IsNumber()
  maxFiles?: number;

  @IsOptional()
  @IsNumber()
  maxFileSizeMb?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedFileTypes?: string[];

  @IsOptional()
  @IsNumber()
  maxSelect?: number;

  @IsOptional()
  @IsNumber()
  minSelect?: number;

  @IsOptional()
  @IsBoolean()
  allowOther?: boolean;

  @IsOptional()
  @IsArray()
  exclusivePairs?: string[][];
}

export class AchievementAttributeFieldDto {
  @IsString()
  key!: string;

  @IsString()
  label!: string;

  @IsOptional()
  @IsString()
  mapsTo?: string;

  @IsEnum(['text', 'number', 'date', 'select', 'textarea', 'file'])
  type!: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'file';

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
