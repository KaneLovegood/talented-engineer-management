import { IsString, Length, Matches } from 'class-validator';

export class VerifyStudentRegistrationDto {
  @IsString()
  @Length(32, 128)
  registrationToken!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must contain exactly six digits.' })
  otp!: string;
}
