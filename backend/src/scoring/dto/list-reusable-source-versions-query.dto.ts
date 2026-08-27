import { IsOptional, IsUUID } from 'class-validator';

export class ListReusableSourceVersionsQueryDto {
  @IsOptional()
  @IsUUID('7')
  excludeVersionId?: string;
}
