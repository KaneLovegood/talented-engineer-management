import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { ROLE_CODES, type RoleCode } from '../auth.types';

@Schema({ collection: 'users', timestamps: true, versionKey: false })
export class AuthUserEntity {
  @Prop({ type: String, lowercase: true, required: true, trim: true, unique: true })
  institutionalCode!: string;

  @Prop({ type: String, lowercase: true, required: true, trim: true, unique: true })
  institutionalEmail!: string;

  @Prop({ type: [String], default: [] })
  facultyCodes!: string[];

  @Prop({ type: String, required: true, trim: true })
  name!: string;

  @Prop({ type: [String], default: [] })
  majorCodes!: string[];

  @Prop({ default: [], type: [String] })
  programIds!: string[];

  @Prop({ type: String, enum: [...ROLE_CODES], required: true })
  role!: RoleCode;

  @Prop({ type: String, required: true, select: false })
  passwordHash!: string;

  @Prop({ type: String, default: 'ACTIVE', enum: ['ACTIVE', 'DISABLED'], required: true })
  status!: 'ACTIVE' | 'DISABLED';

  @Prop({ type: String, trim: true })
  avatarUrl?: string;

  @Prop({ type: String, trim: true })
  avatarStorageKey?: string;

  createdAt!: Date;
}

export type AuthUserDocument = HydratedDocument<AuthUserEntity>;
export const AuthUserSchema = SchemaFactory.createForClass(AuthUserEntity);
// Tìm kiếm hồ sơ theo tên sinh viên (bước 1 của server-side search:
// tìm studentIds rồi mới lọc applications).
AuthUserSchema.index({ name: 1 });
