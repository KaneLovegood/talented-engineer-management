import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { NOTE_COLORS, type NoteColor } from '../user-workspace.types';

@Schema({ _id: false })
export class EmbeddedUserTask {
  @Prop({ default: uuidv7, required: true, type: String })
  _id!: string;

  @Prop({ maxlength: 300, required: true, trim: true, type: String })
  title!: string;

  @Prop({ default: null, type: Date })
  dueDate!: Date | null;

  @Prop({ default: false, required: true, type: Boolean })
  isCompleted!: boolean;

  @Prop({ default: null, type: Date })
  completedAt!: Date | null;

  @Prop({ default: () => new Date(), required: true, type: Date })
  createdAt!: Date;

  @Prop({ default: () => new Date(), required: true, type: Date })
  updatedAt!: Date;
}

export const EmbeddedUserTaskSchema = SchemaFactory.createForClass(EmbeddedUserTask);

@Schema({ _id: false })
export class EmbeddedUserNote {
  @Prop({ default: uuidv7, required: true, type: String })
  _id!: string;

  @Prop({ default: '', maxlength: 200, trim: true, type: String })
  title!: string;

  @Prop({ maxlength: 5000, required: true, trim: true, type: String })
  content!: string;

  @Prop({ default: 'default', enum: NOTE_COLORS, required: true, type: String })
  color!: NoteColor;

  @Prop({ default: false, required: true, type: Boolean })
  isPinned!: boolean;

  @Prop({ default: () => new Date(), required: true, type: Date })
  createdAt!: Date;

  @Prop({ default: () => new Date(), required: true, type: Date })
  updatedAt!: Date;
}

export const EmbeddedUserNoteSchema = SchemaFactory.createForClass(EmbeddedUserNote);

@Schema({ _id: false })
export class EmbeddedUserEvent {
  @Prop({ default: uuidv7, required: true, type: String })
  _id!: string;

  @Prop({ maxlength: 200, required: true, trim: true, type: String })
  title!: string;

  @Prop({ required: true, type: Date })
  startTime!: Date;

  @Prop({ required: true, type: Date })
  endTime!: Date;

  @Prop({ default: null, maxlength: 300, trim: true, type: String })
  location!: string | null;

  @Prop({ default: () => new Date(), required: true, type: Date })
  createdAt!: Date;

  @Prop({ default: () => new Date(), required: true, type: Date })
  updatedAt!: Date;
}

export const EmbeddedUserEventSchema = SchemaFactory.createForClass(EmbeddedUserEvent);

@Schema({ _id: false })
export class EmbeddedUserContact {
  @Prop({ default: uuidv7, required: true, type: String })
  _id!: string;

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

  @Prop({ default: () => new Date(), required: true, type: Date })
  createdAt!: Date;

  @Prop({ default: () => new Date(), required: true, type: Date })
  updatedAt!: Date;
}

export const EmbeddedUserContactSchema = SchemaFactory.createForClass(EmbeddedUserContact);

@Schema({ collection: 'user_workspaces', timestamps: true, versionKey: false })
export class UserWorkspaceEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, unique: true, type: String })
  userId!: string;

  @Prop({ default: [], type: [EmbeddedUserTaskSchema] })
  tasks!: EmbeddedUserTask[];

  @Prop({ default: [], type: [EmbeddedUserNoteSchema] })
  notes!: EmbeddedUserNote[];

  @Prop({ default: [], type: [EmbeddedUserEventSchema] })
  events!: EmbeddedUserEvent[];

  @Prop({ default: [], type: [EmbeddedUserContactSchema] })
  contacts!: EmbeddedUserContact[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type UserWorkspaceDocument = HydratedDocument<UserWorkspaceEntity>;
export const UserWorkspaceSchema = SchemaFactory.createForClass(UserWorkspaceEntity);
