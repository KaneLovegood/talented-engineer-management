import {
  IsArray,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import {
  STUDENT_PROFILE_PUBLISHABLE_FIELDS,
  type StudentProfilePublishableField,
} from '../../auth/schemas/auth-user.schema';

export class UpdateMyStudentProfileDto {
  @IsOptional()
  @Matches(/^[0-9+() -]{8,20}$/)
  phone?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  placeOfBirth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  className?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  specialization?: string;

  @IsOptional()
  @IsArray()
  @IsIn(STUDENT_PROFILE_PUBLISHABLE_FIELDS, { each: true })
  publishedFields?: StudentProfilePublishableField[];
}
