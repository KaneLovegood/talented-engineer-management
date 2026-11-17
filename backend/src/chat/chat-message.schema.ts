import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

@Schema({ collection: 'chat_messages', timestamps: true, versionKey: false })
export class ChatMessageEntity {
  _id!: Types.ObjectId;

  @Prop({ required: true })
  pairKey!: string;

  @Prop({ required: true })
  senderId!: string;

  @Prop({ required: true })
  recipientId!: string;

  @Prop({ required: true, trim: true, maxlength: 4000 })
  content!: string;

  @Prop({ required: true })
  clientMessageId!: string;

  @Prop({ type: Date, default: null })
  readAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessageEntity);
ChatMessageSchema.index({ pairKey: 1, _id: -1 });
ChatMessageSchema.index({ senderId: 1, _id: -1 });
ChatMessageSchema.index({ recipientId: 1, readAt: 1, _id: -1 });
ChatMessageSchema.index({ senderId: 1, clientMessageId: 1 }, { unique: true });
