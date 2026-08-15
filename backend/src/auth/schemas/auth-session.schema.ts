import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'auth_sessions', timestamps: true, versionKey: false })
export class AuthSessionEntity {
  @Prop({ required: true, unique: true })
  sessionId!: string;

  @Prop({ index: true, required: true })
  userId!: string;

  @Prop({ required: true })
  refreshTokenHash!: string;

  @Prop()
  previousRefreshTokenHash?: string;

  @Prop()
  previousRefreshTokenValidUntil?: Date;

  @Prop({ expires: 0, required: true })
  expiresAt!: Date;
}

export type AuthSessionDocument = HydratedDocument<AuthSessionEntity>;
export const AuthSessionSchema = SchemaFactory.createForClass(AuthSessionEntity);
