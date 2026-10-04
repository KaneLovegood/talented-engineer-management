import { IsString, Matches } from 'class-validator';

export class VerifyForgotPasswordOtpDto {
  @IsString()
  resetToken!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Mã OTP phải gồm 6 chữ số.' })
  otp!: string;
}
