import { IsDateString, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateClassStudentDto {
  /**
   * Canonical student full name. Legacy `name` below is kept as a
   * backward-compatible alias — when both are sent, this one wins.
   */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  /** @deprecated Alias of `fullName` — prefer the canonical field. */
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
