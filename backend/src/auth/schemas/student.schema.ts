import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'students', timestamps: true, versionKey: false })
export class StudentEntity {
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
}

export type StudentDocument = HydratedDocument<StudentEntity>;
export const StudentSchema = SchemaFactory.createForClass(StudentEntity);
