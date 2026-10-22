import { IsArray, IsOptional, IsString } from 'class-validator';

export class RemindUnsubmittedDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  applicationIds?: string[];

  @IsOptional()
  @IsString()
  customMessage?: string;
}
