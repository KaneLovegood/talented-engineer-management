import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreateProgramClassDto {
  @IsString()
  @Length(1, 30)
  code!: string;

  @IsString()
  @Length(1, 120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminReason?: string;
}
