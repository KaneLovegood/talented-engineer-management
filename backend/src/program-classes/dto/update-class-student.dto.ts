import { IsDateString, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateClassStudentDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Matches(/^[0-9+() -]{8,20}$/)
  phone?: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
