import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class MoveEnrollmentClassDto {
  @IsOptional()
  @IsUUID('7')
  classId?: string | null;

  @IsOptional()
  @IsUUID('7')
  expectedClassId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
