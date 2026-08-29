import { IsString, Length } from 'class-validator';

export class ResendStudentRegistrationOtpDto {
  @IsString()
  @Length(32, 128)
  registrationToken!: string;
}
