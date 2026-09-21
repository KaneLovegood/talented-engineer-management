import { IsOptional, IsString, MinLength } from 'class-validator';

export class DeleteProgramDto {
  @IsString()
  @MinLength(1)
  password!: string;

  @IsOptional()
  @IsString()
  adminReason?: string;
}
