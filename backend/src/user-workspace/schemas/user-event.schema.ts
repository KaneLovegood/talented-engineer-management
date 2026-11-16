import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { WORKSPACE_LIMITS } from '../user-workspace.types';

@Schema({ collection: 'user_events', timestamps: true, versionKey: false })
export class UserEventEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  userId!: string;

  @Prop({ min: 0, max: WORKSPACE_LIMITS.events - 1, required: true, type: Number })
  quotaSlot!: number;

  @Prop({ maxlength: 200, required: true, trim: true, type: String })
  title!: string;

  @Prop({ index: true, required: true, type: Date })
  startTime!: Date;

  @Prop({ required: true, type: Date })
  endTime!: Date;

  @Prop({ default: null, maxlength: 300, trim: true, type: String })
  location!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type UserEventDocument = HydratedDocument<UserEventEntity>;
export const UserEventSchema = SchemaFactory.createForClass(UserEventEntity);
UserEventSchema.index({ userId: 1, startTime: 1 });
UserEventSchema.index({ userId: 1, quotaSlot: 1 }, { unique: true });
