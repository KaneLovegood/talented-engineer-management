import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const uppercase = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateProgramDto {
  @Transform(uppercase)
  @IsString()
  @Length(3, 30)
  @Matches(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/, {
    message: 'Mã chương trình chỉ gồm chữ in hoa, số và dấu gạch nối.',
  })
  code!: string;

  @Transform(trim)
  @IsString()
  @Length(5, 150)
  name!: string;

  @Transform(uppercase)
  @IsString()
  @Length(2, 30)
  majorCode!: string;

  @Transform(trim)
  @IsString()
  @Length(20, 1_000)
  description!: string;

  @IsInt()
  @Min(2000)
  @Max(2100)
  cohortYear!: number;

  @IsInt()
  @Min(1)
  @Max(10)
  totalKstnYears!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsMongoId({ each: true })
  criteriaProfileIds!: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  scoringRuleSetVersionIds?: string[];

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
