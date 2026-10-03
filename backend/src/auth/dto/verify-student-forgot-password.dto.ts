import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class VerifyStudentForgotPasswordDto {
  @IsString()
  @MinLength(2, { message: 'Mã số sinh viên phải có ít nhất 2 ký tự.' })
  @MaxLength(32, { message: 'Mã số sinh viên quá dài.' })
  studentCode!: string;

  @IsString()
  @MinLength(2, { message: 'Họ và tên phải có ít nhất 2 ký tự.' })
  @MaxLength(120, { message: 'Họ và tên quá dài.' })
  fullName!: string;

  @IsString()
  @IsEmail({}, { message: 'Email không hợp lệ.' })
  @MaxLength(254, { message: 'Email quá dài.' })
  email!: string;
}
