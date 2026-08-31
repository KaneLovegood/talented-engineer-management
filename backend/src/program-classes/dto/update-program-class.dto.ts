import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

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
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
