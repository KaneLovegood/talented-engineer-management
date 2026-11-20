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
  @Matches(/^\d{8}$/, {
    message: 'Mã số sinh viên phải gồm đúng 8 chữ số (Ví dụ: 22684551).',
  })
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
  @Matches(/^(?:K)?(1[6-9]|2[0-5])$/i, {
    message: 'Khóa sinh viên không hợp lệ (Ví dụ: 19 hoặc K19, hợp lệ từ K16 đến K25).',
  })
  cohort!: string;

  /**
   * Canonical student email. `email` below is a legacy alias kept for
   * backward compatibility — when both are sent, this one wins.
   */
  @IsOptional()
  @IsString()
  @IsEmail()
  @Matches(/^[^@\s]+@(student|sv)\.iuh\.edu\.vn$/i, {
    message: 'Email phải thuộc tên miền @student.iuh.edu.vn hoặc @sv.iuh.edu.vn.',
  })
  @MaxLength(254)
  institutionalEmail?: string;

  /** @deprecated Alias of `institutionalEmail` — prefer the canonical field. */
  @IsOptional()
  @IsString()
  @IsEmail()
  @Matches(/^[^@\s]+@(student|sv)\.iuh\.edu\.vn$/i, {
    message: 'Email phải thuộc tên miền @student.iuh.edu.vn hoặc @sv.iuh.edu.vn.',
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

  @IsOptional()
  @IsString()
  captchaToken?: string;
}
