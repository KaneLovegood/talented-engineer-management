import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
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

  /**
   * Canonical identifier is `majorCode` (e.g. `SE`). `majorId` is kept as a
   * backward-compatible alias accepting either a MongoId or a major code.
   * At least one of `majorId` / `majorCode` is required (enforced service-level).
   */
  @ValidateIf((o: StudentRegisterDto) => !o.majorCode)
  @IsOptional()
  @IsString()
  majorId?: string;

  @ValidateIf((o: StudentRegisterDto) => !o.majorId)
  @IsOptional()
  @IsString()
  @MaxLength(30)
  majorCode?: string;

  @IsString()
  @Matches(/^(?:K)?[1-9]\d*$/i, {
    message: 'Khóa sinh viên chỉ gồm chữ số (Ví dụ: 19 hoặc K19).',
  })
  cohort!: string;

  /**
   * Canonical student email. `email` below is a legacy alias kept for
   * backward compatibility — when both are sent, this one wins.
   */
  @IsOptional()
  @IsString()
  @IsEmail()
  @Matches(/^[^@\s]+@student\.iuh\.edu\.vn$/i, {
    message: 'Email must use the student.iuh.edu.vn domain.',
  })
  @MaxLength(254)
  institutionalEmail?: string;

  /** @deprecated Alias of `institutionalEmail` — prefer the canonical field. */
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
