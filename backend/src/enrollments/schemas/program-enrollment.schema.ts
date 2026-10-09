import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { PROGRAM_ENROLLMENT_STATUSES, type ProgramEnrollmentStatus } from '../enrollments.types';

@Schema({ collection: 'program_enrollments', timestamps: true, versionKey: false })
export class ProgramEnrollmentEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ default: null, index: true, type: String })
  classId!: string | null;

  @Prop({ default: null, index: true, type: String })
  lastClassId!: string | null;

  /**
   * Admission cycle. Retain the persisted name `entryCycleId` as a single
   * source of truth; map it to `admissionCycleId` only at API boundaries.
   */
  @Prop({ index: true, required: true, type: String })
  entryCycleId!: string;

  /**
   * Hồ sơ xét tuyển nguồn đã tạo ra enrollment này (xác nhận xếp lớp).
   * Dùng để trả đúng hồ sơ về APPROVED khi bỏ lớp và hoàn tác.
   */
  @Prop({ default: null, index: true, type: String })
  admissionApplicationId!: string | null;

  /** @deprecated Historical data only. Reviews no longer track a KSTN year. */
  @Prop({ default: null, min: 1, type: Number })
  currentKstnYear!: number | null;

  @Prop({ required: true, type: String })
  programId!: string;

  @Prop({
    default: 'ACTIVE',
    enum: PROGRAM_ENROLLMENT_STATUSES,
    required: true,
    type: String,
  })
  status!: ProgramEnrollmentStatus;

  @Prop({ index: true, required: true, type: String })
  studentId!: string;

  @Prop({ required: true, type: Date })
  admittedAt!: Date;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ProgramEnrollmentDocument = HydratedDocument<ProgramEnrollmentEntity>;
export const ProgramEnrollmentSchema = SchemaFactory.createForClass(ProgramEnrollmentEntity);
ProgramEnrollmentSchema.index({ programId: 1, status: 1 });
ProgramEnrollmentSchema.index({ programId: 1, status: 1, studentId: 1, classId: 1 });
ProgramEnrollmentSchema.index({ classId: 1, status: 1 });
ProgramEnrollmentSchema.index(
  { studentId: 1, programId: 1 },
  { partialFilterExpression: { status: 'ACTIVE' }, unique: true },
);
