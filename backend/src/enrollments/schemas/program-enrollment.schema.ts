import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { PROGRAM_ENROLLMENT_STATUSES, type ProgramEnrollmentStatus } from '../enrollments.types';

export const PROGRESSION_DECISIONS = ['PROMOTED', 'RETAINED', 'COMPLETED', 'REMOVED'] as const;
export type ProgressionDecision = (typeof PROGRESSION_DECISIONS)[number];

@Schema({ _id: false })
export class EmbeddedEnrollmentProgression {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  decidedByUserId!: string;

  @Prop({ enum: [...PROGRESSION_DECISIONS], required: true, type: String })
  decision!: ProgressionDecision;

  @Prop({ required: true, type: Date })
  effectiveAt!: Date;

  @Prop({ required: true, type: String })
  evaluationCycleId!: string;

  /** KSTN year prior to this progression decision. */
  @Prop({ default: null, min: 1, type: Number })
  fromKstnYear!: number | null;

  /** KSTN year resulting from this progression decision. */
  @Prop({ default: null, min: 1, type: Number })
  toKstnYear!: number | null;

  @Prop({ default: () => new Date(), type: Date })
  createdAt?: Date;
}

export const EmbeddedEnrollmentProgressionSchema = SchemaFactory.createForClass(
  EmbeddedEnrollmentProgression,
);

export type EnrollmentProgressionRecord = EmbeddedEnrollmentProgression & {
  enrollmentId: string;
};

export function getEnrollmentProgressionHistory(
  enrollment:
    | { _id?: string; progressionHistory?: EmbeddedEnrollmentProgression[] | null }
    | null
    | undefined,
): EnrollmentProgressionRecord[] {
  if (!enrollment || !Array.isArray(enrollment.progressionHistory)) {
    return [];
  }
  const enrollmentId = String(enrollment._id ?? '');
  return enrollment.progressionHistory.map((item) => ({
    ...item,
    enrollmentId,
  }));
}

@Schema({ collection: 'program_enrollments', timestamps: true, versionKey: false })
export class ProgramEnrollmentEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ default: null, type: String })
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

  /** Current KSTN year of this enrollment, incremented upon PROMOTED roster outcomes. */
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

  /** Embedded progression audit entries (replaces `enrollment_progression_history`). */
  @Prop({ default: [], type: [EmbeddedEnrollmentProgressionSchema] })
  progressionHistory!: EmbeddedEnrollmentProgression[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type ProgramEnrollmentDocument = HydratedDocument<ProgramEnrollmentEntity>;
export const ProgramEnrollmentSchema = SchemaFactory.createForClass(ProgramEnrollmentEntity);
ProgramEnrollmentSchema.index({ programId: 1, status: 1, studentId: 1, classId: 1 });
ProgramEnrollmentSchema.index({ classId: 1, status: 1 });
ProgramEnrollmentSchema.index({ 'progressionHistory.evaluationCycleId': 1 }, { sparse: true });
ProgramEnrollmentSchema.index(
  { studentId: 1, programId: 1 },
  { partialFilterExpression: { status: 'ACTIVE' }, unique: true },
);
