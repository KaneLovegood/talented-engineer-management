import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UndoApplicationTransitionDto {
  @IsOptional()
  @IsUUID()
  transitionId?: string;

  /** Lý do hoàn tác (tùy chọn, luôn được ghi vào lịch sử). */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
