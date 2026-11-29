import {
  ArrayNotEmpty,
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsOptional,
  IsUUID,
} from 'class-validator';

export class UnlockActiveEditDto {
  @IsBoolean()
  @Equals(true, {
    message: 'Bạn cần xác nhận đồng ý đặt lại dữ liệu các đợt bị ảnh hưởng trước khi mở khóa.',
  })
  confirmed!: boolean;

  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;
}

export class CompleteActiveEditDto {
  @IsOptional()
  @IsDateString()
  expectedUpdatedAt?: string;
}

export class ReopenPausedCyclesDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'Cần chọn ít nhất một đợt để mở lại.' })
  @IsUUID('7', { each: true })
  cycleIds!: string[];
}
