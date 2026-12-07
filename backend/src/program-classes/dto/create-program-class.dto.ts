import { IsInt, IsOptional, IsString, Length, MaxLength, Min } from 'class-validator';

export class CreateProgramClassDto {
  @IsString()
  @Length(1, 30)
  code!: string;

  @IsString()
  @Length(1, 120)
  name!: string;

  @IsInt()
  @Min(1)
  capacity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  homeroomTeacherName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
