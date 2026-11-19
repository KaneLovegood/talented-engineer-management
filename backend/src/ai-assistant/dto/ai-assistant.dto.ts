import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class SendAiMessageDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Nội dung câu hỏi không được để trống.' })
  @MaxLength(2000, { message: 'Câu hỏi tối đa 2000 ký tự.' })
  content!: string;

  @IsUUID(undefined, { message: 'clientMessageId phải là UUID hợp lệ.' })
  clientMessageId!: string;

  @IsOptional()
  @IsUUID(undefined, { message: 'conversationId phải là UUID hợp lệ.' })
  conversationId?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(200)
  currentPath?: string;
}

export class AiHistoryQueryDto {
  @IsOptional()
  @IsUUID(undefined, { message: 'conversationId phải là UUID hợp lệ.' })
  conversationId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AiConversationParamsDto {
  @IsUUID(undefined, { message: 'conversationId phải là UUID hợp lệ.' })
  conversationId!: string;
}
