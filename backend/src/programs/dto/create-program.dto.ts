import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { ENTRY_COHORT_CODE_PATTERN } from '../program-cohort';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

const uppercase = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateProgramClassDto {
  @Transform(uppercase)
  @IsString()
  @Length(2, 50)
  @Matches(/^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/)
  code!: string;
}

export class CreateProgramDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(26)
  @ArrayUnique((programClass: CreateProgramClassDto) => programClass.code)
  @ValidateNested({ each: true })
  @Type(() => CreateProgramClassDto)
  classes!: CreateProgramClassDto[];

  @Transform(uppercase)
  @IsString()
  @Length(3, 30)
  @Matches(/^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/, {
    message: 'Mã chương trình chỉ gồm chữ in hoa, số, dấu gạch dưới và dấu gạch nối.',
  })
  code!: string;

  @Transform(trim)
  @IsString()
  @Length(2, 150)
  name!: string;

  @Transform(uppercase)
  @IsString()
  @Length(2, 30)
  majorCode!: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(1_000)
  description?: string;

  @Transform(uppercase)
  @IsString()
  @Matches(ENTRY_COHORT_CODE_PATTERN, {
    message: 'Khóa tuyển sinh phải có định dạng K và một số nguyên dương, ví dụ K18.',
  })
  entryCohortCode!: string;

  @IsInt()
  @Min(1)
  studentsPerClass!: number;

  @IsInt()
  @Min(1)
  @Max(10)
  totalKstnYears!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  scoringRuleSetVersionIds!: string[];

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
