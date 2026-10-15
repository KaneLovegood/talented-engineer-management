import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

/**
 * Khóa tuần tự hóa theo sinh viên cho thao tác nộp ADMISSION và xếp lớp.
 * Nộp và xếp lớp ở hai đợt khác nhau vẫn ghi chung một khóa theo studentId
 * trong transaction nên hai thao tác đồng thời không thể cùng thắng.
 */
@Schema({ collection: 'student_submission_locks', timestamps: true, versionKey: false })
export class StudentSubmissionLockEntity {
  @Prop({ required: true, type: String, unique: true })
  _id!: string;

  @Prop({ default: 0, type: Number })
  revision!: number;
}

export type StudentSubmissionLockDocument = HydratedDocument<StudentSubmissionLockEntity>;
export const StudentSubmissionLockSchema = SchemaFactory.createForClass(
  StudentSubmissionLockEntity,
);
