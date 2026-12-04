import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class DeleteCycleDto {
  @IsOptional()
  @IsString()
  adminReason?: string;

  @IsOptional()
  @IsBoolean()
  finalizePromotion?: boolean;
}
