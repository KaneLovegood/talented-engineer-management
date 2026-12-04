import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class AiImageAttachmentDto {
  @IsString()
  @MaxLength(5_500_000, { message: 'Ảnh đính kèm vượt quá giới hạn dung lượng cho phép.' })
  @Matches(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, {
    message: 'Định dạng ảnh đính kèm không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP).',
  })
  dataUrl!: string;

  @IsIn(['image/jpeg', 'image/png', 'image/webp'], {
    message: 'Chỉ hỗ trợ ảnh định dạng JPEG, PNG hoặc WEBP.',
  })
  mimeType!: 'image/jpeg' | 'image/png' | 'image/webp';

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(160)
  name?: string;
}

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
  @MaxLength(240)
  currentPath?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => AiImageAttachmentDto)
  attachment?: AiImageAttachmentDto;
}

export class ConfirmAiPersonalActionDto {
  @IsUUID(undefined, { message: 'messageId phải là UUID hợp lệ.' })
  messageId!: string;

  @IsIn(['CREATE_TASK', 'CREATE_CALENDAR_EVENT'], {
    message: 'Loại hành động chỉ hỗ trợ tạo nhiệm vụ hoặc sự kiện lịch cá nhân.',
  })
  type!: 'CREATE_TASK' | 'CREATE_CALENDAR_EVENT';

  @Transform(trimString)
  @IsString()
  @MinLength(1, { message: 'Tiêu đề không được để trống.' })
  @MaxLength(160, { message: 'Tiêu đề tối đa 160 ký tự.' })
  title!: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(64)
  dueDate?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(64)
  startTime?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(64)
  endTime?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  location?: string;
}

export class RunAiEvalSuiteDto {
  @IsOptional()
  @IsBoolean()
  runLlm?: boolean;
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

export class TestAiProviderDto {
  @IsIn(['openrouter', 'gemini', 'groq', 'openai-compatible', 'ollama'], {
    message: 'Loại nhà cung cấp không hợp lệ.',
  })
  provider!: 'openrouter' | 'gemini' | 'groq' | 'openai-compatible' | 'ollama';

  @Transform(trimString)
  @IsString()
  @MinLength(4)
  @MaxLength(400)
  baseUrl!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  model!: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  apiKey?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  existingProviderId?: string;
}

export class ListAiProviderModelsDto {
  @IsIn(['openrouter', 'gemini', 'groq', 'openai-compatible', 'ollama'], {
    message: 'Loại nhà cung cấp không hợp lệ.',
  })
  provider!: 'openrouter' | 'gemini' | 'groq' | 'openai-compatible' | 'ollama';

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(400)
  baseUrl?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  apiKey?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(120)
  existingProviderId?: string;
}

export class HealthCheckDraftProviderItemDto {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  id!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label!: string;

  @IsIn(['openrouter', 'gemini', 'groq', 'openai-compatible', 'ollama'])
  provider!: 'openrouter' | 'gemini' | 'groq' | 'openai-compatible' | 'ollama';

  @Transform(trimString)
  @IsString()
  @MinLength(4)
  @MaxLength(400)
  baseUrl!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(180)
  model!: string;

  @IsBoolean()
  enabled!: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  priority!: number;

  @IsIn(['general', 'fast', 'smart'])
  role!: 'general' | 'fast' | 'smart';

  @IsOptional()
  @IsBoolean()
  supportsTools?: boolean;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  apiKey?: string;

  @IsOptional()
  @IsBoolean()
  apiKeyConfigured?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  apiKeyMask?: string;
}

export class HealthCheckDraftOrchestrationDto {
  @IsOptional()
  @IsBoolean()
  allowEnvFallback?: boolean;

  @IsOptional()
  @IsBoolean()
  enableHybridPreGrounding?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  maxToolIterations?: number;

  @IsOptional()
  @IsIn(['priority_fallback', 'smart_routing'])
  routingStrategy?: 'priority_fallback' | 'smart_routing';

  @IsOptional()
  @IsBoolean()
  strictGrounding?: boolean;
}

export class AiAgentHealthCheckDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => HealthCheckDraftOrchestrationDto)
  draftOrchestration?: HealthCheckDraftOrchestrationDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => HealthCheckDraftProviderItemDto)
  draftProviders?: HealthCheckDraftProviderItemDto[];
}
