import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const STUDENT_PROFILE_PUBLISHABLE_FIELDS = [
  'institutionalEmail',
  'phone',
  'dateOfBirth',
  'placeOfBirth',
] as const;
export type StudentProfilePublishableField = (typeof STUDENT_PROFILE_PUBLISHABLE_FIELDS)[number];

@Schema({ collection: 'student_profiles', timestamps: true, versionKey: false })
export class StudentProfileEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, unique: true })
  userId!: string;

  @Prop({ trim: true })
  studentCode?: string;

  @Prop({ trim: true })
  majorId?: string;

  @Prop({ trim: true })
  cohort?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ type: Date })
  dateOfBirth?: Date;

  @Prop({ trim: true })
  placeOfBirth?: string;

  @Prop({ trim: true })
  className?: string;

  @Prop({ trim: true })
  specialization?: string;

  @Prop({ select: false, trim: true })
  avatarStorageKey?: string;

  @Prop({ default: [], enum: STUDENT_PROFILE_PUBLISHABLE_FIELDS, type: [String] })
  publishedFields!: StudentProfilePublishableField[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type StudentProfileDocument = HydratedDocument<StudentProfileEntity>;
export const StudentProfileSchema = SchemaFactory.createForClass(StudentProfileEntity);
