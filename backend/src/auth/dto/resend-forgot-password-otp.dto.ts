import { IsString } from 'class-validator';

export class ResendForgotPasswordOtpDto {
  @IsString()
  resetToken!: string;
}
