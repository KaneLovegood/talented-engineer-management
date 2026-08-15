import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { ROLE_CODES, type RoleCode } from '../auth.types';

@Schema({ collection: 'users', timestamps: true, versionKey: false })
export class AuthUserEntity {
  @Prop({ lowercase: true, required: true, trim: true, unique: true })
  institutionalCode!: string;

  @Prop({ lowercase: true, required: true, trim: true, unique: true })
  institutionalEmail!: string;

  @Prop({ default: [], type: [String] })
  facultyCodes!: string[];

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: [], type: [String] })
  majorCodes!: string[];

  @Prop({ default: [], type: [String] })
  programCodes!: string[];

  @Prop({ enum: [...ROLE_CODES], required: true, type: String })
  role!: RoleCode;

  @Prop({ required: true, select: false })
  passwordHash!: string;

  @Prop({ default: 'ACTIVE', enum: ['ACTIVE', 'DISABLED'], required: true, type: String })
  status!: 'ACTIVE' | 'DISABLED';

  createdAt!: Date;
}

export type AuthUserDocument = HydratedDocument<AuthUserEntity>;
export const AuthUserSchema = SchemaFactory.createForClass(AuthUserEntity);
