import { IsEnum, IsOptional, IsUUID, Matches } from 'class-validator';

export class CycleCreationOptionsQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{4}$/)
  academicYear?: string;

  @IsOptional()
  @IsUUID('7')
  programId?: string;

  @IsOptional()
  @IsEnum(['ADMISSION', 'PROMOTION', 'COMPLETION', 'SUPPLEMENTARY_RECRUITMENT'])
  type?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'SUPPLEMENTARY_RECRUITMENT';
}
