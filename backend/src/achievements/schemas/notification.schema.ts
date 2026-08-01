import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'notifications', timestamps: { createdAt: true, updatedAt: false } })
export class NotificationEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  recipientUserId!: string;

  @Prop({ index: true, required: true, type: String })
  applicationId!: string;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ required: true, trim: true })
  message!: string;

  @Prop({ default: null, type: Date })
  readAt!: Date | null;

  createdAt!: Date;
}

export type NotificationDocument = HydratedDocument<NotificationEntity>;
export const NotificationSchema = SchemaFactory.createForClass(NotificationEntity);
NotificationSchema.index({ recipientUserId: 1, createdAt: -1 });
