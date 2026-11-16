import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { WORKSPACE_LIMITS } from '../user-workspace.types';

@Schema({ collection: 'user_contacts', timestamps: true, versionKey: false })
export class UserContactEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  userId!: string;

  @Prop({ min: 0, max: WORKSPACE_LIMITS.contacts - 1, required: true, type: Number })
  quotaSlot!: number;

  @Prop({ maxlength: 120, required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: null, maxlength: 254, trim: true, type: String })
  email!: string | null;

  @Prop({ default: null, maxlength: 30, trim: true, type: String })
  phone!: string | null;

  @Prop({ default: null, maxlength: 120, trim: true, type: String })
  role!: string | null;

  @Prop({ default: null, maxlength: 120, trim: true, type: String })
  department!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type UserContactDocument = HydratedDocument<UserContactEntity>;
export const UserContactSchema = SchemaFactory.createForClass(UserContactEntity);
UserContactSchema.index({ userId: 1, name: 1 });
UserContactSchema.index({ userId: 1, quotaSlot: 1 }, { unique: true });
