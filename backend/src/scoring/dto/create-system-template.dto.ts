import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateSystemTemplateDto {
  @IsIn(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  templateKind!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @IsString()
  @MaxLength(200)
  name!: string;

  @IsString()
  @MaxLength(1000)
  description!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  authorName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  authorRole?: string;
}

