import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { CUSTOM_ROLE_CODE_REGEX, type RoleCode } from '../auth.types';

export const STUDENT_PROFILE_PUBLISHABLE_FIELDS = [
  'institutionalEmail',
  'phone',
  'dateOfBirth',
  'placeOfBirth',
] as const;
export type StudentProfilePublishableField = (typeof STUDENT_PROFILE_PUBLISHABLE_FIELDS)[number];

@Schema({ _id: false })
export class EmbeddedStudentProfile {
  @Prop({ required: true, trim: true, type: String })
  fullName!: string;

  @Prop({ required: true, type: String })
  majorId!: string;

  @Prop({ required: true, trim: true, type: String })
  cohort!: string;

  @Prop({ required: true, trim: true, type: String })
  studentCode!: string;

  @Prop({ trim: true, type: String })
  phone?: string;

  @Prop({ type: Date })
  dateOfBirth?: Date;

  @Prop({ trim: true, type: String })
  placeOfBirth?: string;

  @Prop({ trim: true, type: String })
  className?: string;

  @Prop({ trim: true, type: String })
  gender?: string;

  @Prop({ trim: true, type: String })
  specialization?: string;

  @Prop({ default: [], enum: STUDENT_PROFILE_PUBLISHABLE_FIELDS, type: [String] })
  publishedFields!: StudentProfilePublishableField[];
}

export const EmbeddedStudentProfileSchema = SchemaFactory.createForClass(EmbeddedStudentProfile);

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
   * Canonical display name. `displayName` (on DTOs/records) is only an alias of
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

  /** Account grants that supplement the currently assigned role permissions. */
  @Prop({ default: [], type: [String] })
  permissionGrants!: string[];

  /** Role permissions explicitly disabled for this account. */
  @Prop({ default: [], type: [String] })
  permissionRevocations!: string[];

  @Prop({
    type: String,
    match: CUSTOM_ROLE_CODE_REGEX,
    required: true,
    trim: true,
    uppercase: true,
  })
  role!: RoleCode;

  @Prop({ type: String, required: true, select: false })
  passwordHash!: string;

  @Prop({ type: String, default: 'ACTIVE', enum: ['ACTIVE', 'DISABLED'], required: true })
  status!: 'ACTIVE' | 'DISABLED';

  @Prop({ type: String, trim: true })
  phone?: string;

  @Prop({ type: Date })
  dateOfBirth?: Date;

  @Prop({ type: String, trim: true })
  avatarUrl?: string;

  /**
   * BE-only raw object key. Single persisted source of truth across users/profiles.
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

  /** Embedded 1:1 student profile (replaces separate `students` collection). */
  @Prop({ default: null, type: EmbeddedStudentProfileSchema })
  studentProfile?: EmbeddedStudentProfile | null;

  /**
   * Per-user transaction serialization counter (replaces `student_submission_locks`).
   * Incremented inside MongoDB transactions to serialize concurrent submissions,
   * warehouse mutations, and class allocations for the same student.
   */
  @Prop({ default: 0, type: Number })
  submissionLockRevision!: number;

  createdAt!: Date;
}

export type AuthUserDocument = HydratedDocument<AuthUserEntity>;
export const AuthUserSchema = SchemaFactory.createForClass(AuthUserEntity);
// Tìm kiếm hồ sơ theo tên sinh viên (bước 1 của server-side search:
// tìm studentIds rồi mới lọc applications).
AuthUserSchema.index({ name: 1 });
AuthUserSchema.index(
  { 'studentProfile.studentCode': 1 },
  {
    partialFilterExpression: { 'studentProfile.studentCode': { $type: 'string' } },
    unique: true,
  },
);
AuthUserSchema.index({ 'studentProfile.majorId': 1 }, { sparse: true });
