import { IsInt, IsOptional, IsString, Length, MaxLength, Min } from 'class-validator';

export class UpdateProgramClassDto {
  @IsOptional()
  @IsString()
  @Length(1, 30)
  code?: string;

  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  homeroomTeacherName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
