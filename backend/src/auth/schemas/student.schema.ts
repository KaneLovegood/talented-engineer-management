import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export const STUDENT_PROFILE_PUBLISHABLE_FIELDS = [
  'institutionalEmail',
  'phone',
  'dateOfBirth',
  'placeOfBirth',
] as const;
export type StudentProfilePublishableField = (typeof STUDENT_PROFILE_PUBLISHABLE_FIELDS)[number];

@Schema({ collection: 'students', timestamps: true, versionKey: false })
export class StudentEntity {
  /**
   * Legacy link field pointing to `users._id`.
   * Canonical persisted reference to `users._id`. The API can expose `userId`
   * via its mapper without writing a second copy of the identifier.
   */
  @Prop({ index: true, required: true, unique: true })
  accountId!: string;

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop({ index: true, required: true })
  majorId!: string;

  @Prop({ required: true, trim: true })
  cohort!: string;

  @Prop({ required: true, trim: true, unique: true })
  studentCode!: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ type: Date })
  dateOfBirth?: Date;

  @Prop({ trim: true })
  placeOfBirth?: string;

  @Prop({ trim: true })
  className?: string;

  @Prop({ trim: true })
  gender?: string;

  @Prop({ trim: true })
  specialization?: string;

  @Prop({ select: false, trim: true })
  avatarStorageKey?: string;

  @Prop({ default: [], enum: STUDENT_PROFILE_PUBLISHABLE_FIELDS, type: [String] })
  publishedFields!: StudentProfilePublishableField[];
}

export type StudentDocument = HydratedDocument<StudentEntity>;
export const StudentSchema = SchemaFactory.createForClass(StudentEntity);
