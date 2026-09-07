import { IsOptional, IsUUID } from 'class-validator';

export class CloneVersionDto {
  @IsOptional()
  @IsUUID('7')
  sourceVersionId?: string;
}
