import {
  Equals,
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

import { ENTRY_COHORT_CODE_PATTERN } from '../../programs/program-cohort';

export class ApplicationFormDto {
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  placeOfBirth?: string;

  @IsString()
  @Length(3, 30)
  studentCode!: string;

  @IsString()
  @Length(1, 30)
  className!: string;

  @IsString()
  @Matches(ENTRY_COHORT_CODE_PATTERN)
  cohortCode!: string;

  @IsString()
  @Length(2, 120)
  majorName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  specialization?: string;

  @IsString()
  @Length(2, 150)
  facultyName!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[0-9+\s.-]{8,20}$/)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  academicResult?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  languageCertificate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  conductResult?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  academicAchievements?: string;

  @IsBoolean()
  @Equals(true)
  commitmentAccepted!: boolean;
}
