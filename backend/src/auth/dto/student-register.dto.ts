import {
  IsEmail,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class StudentRegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName!: string;

  @IsString()
  @Matches(/^\d+$/, { message: 'Student code must contain digits only.' })
  @MinLength(2, { message: 'Student code must have at least 2 digits.' })
  @MaxLength(32)
  studentCode!: string;

  @IsMongoId()
  majorId!: string;

  @IsString()
  @Matches(/^(?:K)?[1-9]\d*$/i, {
    message: 'Khóa sinh viên chỉ gồm chữ số (Ví dụ: 19 hoặc K19).',
  })
  cohort!: string;

  @IsOptional()
  @IsString()
  @IsEmail()
  @Matches(/^[^@\s]+@student\.iuh\.edu\.vn$/i, {
    message: 'Email must use the student.iuh.edu.vn domain.',
  })
  @MaxLength(254)
  email?: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  confirmPassword!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  specialization?: string;
}
