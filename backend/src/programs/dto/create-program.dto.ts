import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { ENTRY_COHORT_CODE_PATTERN } from '../program-cohort';
import { PROGRAM_STATUSES, type ProgramStatus } from '../schemas/program.schema';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

const uppercase = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateProgramInitialClassDto {
  @Transform(uppercase)
  @IsString()
  @Length(2, 50)
  @Matches(/^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/)
  code!: string;

  @IsInt()
  @Min(1)
  capacity!: number;
}

export type CreateProgramClassDto = CreateProgramInitialClassDto;

export class CreateProgramDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(26)
  @ArrayUnique((programClass: CreateProgramInitialClassDto) => programClass.code)
  @ValidateNested({ each: true })
  @Type(() => CreateProgramInitialClassDto)
  classes!: CreateProgramInitialClassDto[];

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

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;

  @Transform(uppercase)
  @IsOptional()
  @IsIn(PROGRAM_STATUSES)
  status?: ProgramStatus;
}
