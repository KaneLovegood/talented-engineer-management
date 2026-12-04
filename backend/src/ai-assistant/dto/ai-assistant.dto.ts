import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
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

export class AiStatusQueryDto {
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

export class AiMessageParamsDto {
  @IsUUID(undefined, { message: 'messageId phải là UUID hợp lệ.' })
  messageId!: string;
}

export class SubmitAiFeedbackDto {
  @IsIn(['up', 'down'], { message: 'Đánh giá chỉ nhận giá trị "up" hoặc "down".' })
  rating!: 'up' | 'down';

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(500, { message: 'Ghi chú góp ý tối đa 500 ký tự.' })
  comment?: string;
}

export class AiPlaygroundDto {
  @IsIn(['STUDENT', 'STAFF'], { message: 'Đối tượng kiểm thử phải là STUDENT hoặc STAFF.' })
  audience!: 'STUDENT' | 'STAFF';

  @Transform(trimString)
  @IsString()
  @MinLength(2, { message: 'Câu hỏi kiểm thử tối thiểu 2 ký tự.' })
  @MaxLength(1000, { message: 'Câu hỏi kiểm thử tối đa 1000 ký tự.' })
  query!: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(200)
  currentPath?: string;

  @IsOptional()
  @IsBoolean()
  runLlm?: boolean;
}
