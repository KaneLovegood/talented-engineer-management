import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class MoveEnrollmentClassDto {
  @IsOptional()
  @IsUUID('7')
  classId?: string | null;

  @IsOptional()
  @IsUUID('7')
  expectedClassId?: string | null;

  /**
   * Admin note; service maps it into transition/audit `reason`.
   * Field kept as-is (no rename).
   */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
