import { Type } from 'class-transformer';
import {
  IsDateString,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateAchievementDto {
  @IsUUID()
  achievementTypeId!: string;

  @IsString()
  @MaxLength(200)
  title!: string;

  @IsString()
  @MaxLength(200)
  issuer!: string;

  @IsDateString()
  issuedDate!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  numericValue?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  textValue?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  level?: string;

  @IsOptional()
  @IsObject()
  attributes?: Record<string, unknown>;
}
