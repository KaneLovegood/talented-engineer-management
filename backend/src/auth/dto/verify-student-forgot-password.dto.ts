import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class VerifyStudentForgotPasswordDto {
  @IsString()
  @Matches(/^\d{8}$/, { message: 'Mã số sinh viên phải gồm đúng 8 chữ số (Ví dụ: 22684551).' })
  studentCode!: string;

  @IsString()
  @MinLength(2, { message: 'Họ và tên phải có ít nhất 2 ký tự.' })
  @MaxLength(120, { message: 'Họ và tên quá dài.' })
  fullName!: string;

  @IsString()
  @IsEmail({}, { message: 'Email không hợp lệ.' })
  @Matches(/^[^@\s]+@(student|sv)\.iuh\.edu\.vn$/i, {
    message: 'Email phải thuộc tên miền @student.iuh.edu.vn hoặc @sv.iuh.edu.vn.',
  })
  @MaxLength(254, { message: 'Email quá dài.' })
  email!: string;

  @IsOptional()
  @IsString()
  captchaToken?: string;
}
