import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { NOTE_COLORS, type NoteColor, WORKSPACE_LIMITS } from '../user-workspace.types';

@Schema({ collection: 'user_notes', timestamps: true, versionKey: false })
export class UserNoteEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  userId!: string;

  @Prop({ min: 0, max: WORKSPACE_LIMITS.notes - 1, required: true, type: Number })
  quotaSlot!: number;

  @Prop({ default: '', maxlength: 200, trim: true, type: String })
  title!: string;

  @Prop({ maxlength: 5000, required: true, trim: true, type: String })
  content!: string;

  @Prop({ default: 'default', enum: NOTE_COLORS, required: true, type: String })
  color!: NoteColor;

  @Prop({ default: false, required: true, type: Boolean })
  isPinned!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export type UserNoteDocument = HydratedDocument<UserNoteEntity>;
export const UserNoteSchema = SchemaFactory.createForClass(UserNoteEntity);
UserNoteSchema.index({ userId: 1, updatedAt: -1 });
UserNoteSchema.index({ userId: 1, quotaSlot: 1 }, { unique: true });
