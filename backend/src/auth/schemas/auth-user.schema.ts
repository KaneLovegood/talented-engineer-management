import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { ROLE_CODES, type RoleCode } from '../auth.types';

@Schema({ collection: 'users', timestamps: true, versionKey: false })
export class AuthUserEntity {
  @Prop({ type: String, lowercase: true, required: true, trim: true, unique: true })
  institutionalCode!: string;

  /**
   * Canonical institutional email. `email` (on DTOs/records) is only an alias —
   * always persist/read `institutionalEmail`.
   */
  @Prop({ type: String, lowercase: true, required: true, trim: true, unique: true })
  institutionalEmail!: string;

  @Prop({ type: [String], default: [] })
  facultyCodes!: string[];

  /**
   * Canonical display name. `displayName` (on DTOs/records) is an alias of
   * this field — always persist `name`, expose either.
   */
  @Prop({ type: String, required: true, trim: true })
  name!: string;

  /**
   * Response alias of `name`. Lean queries need explicit mapping in the service.
   */
  get displayName(): string {
    return this.name;
  }

  @Prop({ type: [String], default: [] })
  majorCodes!: string[];

  @Prop({ default: [], type: [String] })
  programIds!: string[];

  /** Additional permission grants assigned directly to this account. */
  @Prop({ default: [], type: [String] })
  directPermissions!: string[];

  /** Account grants that supplement the currently assigned role permissions. */
  @Prop({ default: [], type: [String] })
  permissionGrants!: string[];

  /** Role permissions explicitly disabled for this account. */
  @Prop({ default: [], type: [String] })
  permissionRevocations!: string[];

  @Prop({ type: String, enum: [...ROLE_CODES], required: true })
  role!: RoleCode;

  @Prop({ type: String, required: true, select: false })
  passwordHash!: string;

  @Prop({ type: String, default: 'ACTIVE', enum: ['ACTIVE', 'DISABLED'], required: true })
  status!: 'ACTIVE' | 'DISABLED';

  @Prop({ type: String, trim: true })
  avatarUrl?: string;

  /**
   * BE-only raw object key. Role split: BE persists `avatarStorageKey`,
   * FE consumes only `avatarUrl` (resolved by a service before responding).
   */
  @Prop({ type: String, trim: true })
  avatarStorageKey?: string;

  /**
   * Personal appearance theme (colors, font family, base font size).
   * `null`/missing means the account follows the system default theme.
   */
  @Prop({ type: Object, default: null })
  appearance?: Record<string, string | number> | null;

  createdAt!: Date;
}

export type AuthUserDocument = HydratedDocument<AuthUserEntity>;
export const AuthUserSchema = SchemaFactory.createForClass(AuthUserEntity);
// Tìm kiếm hồ sơ theo tên sinh viên (bước 1 của server-side search:
// tìm studentIds rồi mới lọc applications).
AuthUserSchema.index({ name: 1 });
