import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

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

  @Prop({ select: false, trim: true })
  avatarStorageKey?: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export type StudentProfileDocument = HydratedDocument<StudentProfileEntity>;
export const StudentProfileSchema = SchemaFactory.createForClass(StudentProfileEntity);
