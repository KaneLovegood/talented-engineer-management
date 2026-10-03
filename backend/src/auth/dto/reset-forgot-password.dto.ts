import { IsString, MaxLength, MinLength } from 'class-validator';

export class ResetForgotPasswordDto {
  @IsString()
  resetToken!: string;

  @IsString()
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự.' })
  @MaxLength(128, { message: 'Mật khẩu quá dài.' })
  password!: string;

  @IsString()
  @MinLength(8, { message: 'Mật khẩu xác nhận phải có ít nhất 8 ký tự.' })
  @MaxLength(128, { message: 'Mật khẩu xác nhận quá dài.' })
  confirmPassword!: string;
}
