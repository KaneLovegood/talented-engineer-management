import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { WORKSPACE_LIMITS } from '../user-workspace.types';

@Schema({ collection: 'user_tasks', timestamps: true, versionKey: false })
export class UserTaskEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  userId!: string;

  @Prop({ min: 0, max: WORKSPACE_LIMITS.tasks - 1, required: true, type: Number })
  quotaSlot!: number;

  @Prop({ maxlength: 300, required: true, trim: true, type: String })
  title!: string;

  @Prop({ default: null, type: Date })
  dueDate!: Date | null;

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isCompleted!: boolean;

  @Prop({ default: null, type: Date })
  completedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type UserTaskDocument = HydratedDocument<UserTaskEntity>;
export const UserTaskSchema = SchemaFactory.createForClass(UserTaskEntity);
UserTaskSchema.index({ userId: 1, isCompleted: 1 });
UserTaskSchema.index({ userId: 1, quotaSlot: 1 }, { unique: true });
