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

  /**
   * @deprecated Use `cohort` instead. Kept for backward compatibility.
   * When both are present, `cohort` (canonical, matches `students.cohort`) wins.
   */
  @IsOptional()
  @IsString()
  @Matches(ENTRY_COHORT_CODE_PATTERN)
  cohortCode?: string;

  /**
   * Canonical entry cohort code (e.g. `K18`), matches `students.cohort`.
   * Backward-compatible alias of legacy `cohortCode`; at least one of the
   * two is required (enforced service-level at submit time).
   */
  @IsOptional()
  @IsString()
  @Matches(ENTRY_COHORT_CODE_PATTERN)
  cohort?: string;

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
