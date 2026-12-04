import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type {
  AiCitation,
  AiPendingAction,
  AiSuggestedAction,
  AiTokenUsage,
  AiVisualGuide,
} from '../ai-assistant.types';

export interface AiStoredFeedback {
  comment?: string | null;
  rating: 'up' | 'down';
  updatedAt: Date;
}

@Schema({ collection: 'ai_chat_messages', timestamps: true, versionKey: false })
export class AiChatMessageEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  userId!: string;

  @Prop({ index: true, required: true, type: String })
  conversationId!: string;

  @Prop({ default: null, type: String })
  clientMessageId!: string | null;

  @Prop({ enum: ['user', 'assistant'], required: true, type: String })
  role!: 'user' | 'assistant';

  @Prop({ maxlength: 16000, required: true, trim: true, type: String })
  content!: string;

  @Prop({ default: null, type: String })
  provider!: string | null;

  @Prop({ default: null, type: String })
  model!: string | null;

  @Prop({ default: [], type: [String] })
  toolsUsed!: string[];

  @Prop({ default: [], type: [Object] })
  suggestedActions!: AiSuggestedAction[];

  @Prop({ default: [], type: [Object] })
  citations!: AiCitation[];

  @Prop({ default: [], type: [String] })
  followUpPrompts!: string[];

  @Prop({ default: null, type: Object })
  visualGuide!: AiVisualGuide | null;

  @Prop({ default: null, type: String })
  currentPath!: string | null;

  @Prop({ default: null, type: Number })
  latencyMs!: number | null;

  @Prop({ default: null, type: Object })
  feedback!: AiStoredFeedback | null;

  @Prop({ default: null, type: Object })
  pendingAction!: AiPendingAction | null;

  @Prop({ default: null, type: Object })
  tokenUsage!: AiTokenUsage | null;

  @Prop({ default: null, type: String })
  attachmentName!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type AiChatMessageDocument = HydratedDocument<AiChatMessageEntity>;
export const AiChatMessageSchema = SchemaFactory.createForClass(AiChatMessageEntity);

AiChatMessageSchema.index({ userId: 1, conversationId: 1, createdAt: 1 });
AiChatMessageSchema.index({ userId: 1, updatedAt: -1 });
AiChatMessageSchema.index({ 'feedback.rating': 1, createdAt: -1 });
AiChatMessageSchema.index(
  { userId: 1, clientMessageId: 1, role: 1 },
  {
    name: 'ai_chat_messages_idempotent_user_msg',
    partialFilterExpression: { clientMessageId: { $type: 'string' }, role: 'user' },
    unique: true,
  },
);
// Auto-expire AI chat history after 180 days to bound collection growth
AiChatMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });
