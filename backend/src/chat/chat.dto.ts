import { Transform } from 'class-transformer';
import { IsMongoId, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class ChatPeerParams {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  )
  @IsMongoId()
  peerId!: string;
}

export class ChatHistoryQuery {
  @IsOptional()
  @IsMongoId()
  before?: string;
}

export class SendChatMessageDto {
  @IsString()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(1)
  @MaxLength(4000)
  content!: string;

  @IsUUID('4')
  clientMessageId!: string;
}

export class ReadChatMessagesDto {
  @IsMongoId()
  throughMessageId!: string;
}
