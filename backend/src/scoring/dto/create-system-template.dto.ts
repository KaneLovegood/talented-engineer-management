import { IsIn, IsString, MaxLength } from 'class-validator';

export class CreateSystemTemplateDto {
  @IsIn(['ADMISSION', 'PROMOTION', 'COMPLETION'])
  templateKind!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @IsString()
  @MaxLength(200)
  name!: string;

  @IsString()
  @MaxLength(1000)
  description!: string;
}
