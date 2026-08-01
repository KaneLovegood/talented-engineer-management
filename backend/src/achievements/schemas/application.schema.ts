import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, type HydratedDocument, type Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const APPLICATION_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'NEEDS_SUPPLEMENT',
  'RESUBMITTED',
  'SCORED',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
  'CANCELLED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

@Schema({ collection: 'applications', timestamps: true, versionKey: '__v' })
export class ApplicationEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  studentId!: string;

  @Prop({ index: true, ref: 'EvaluationCycleEntity', required: true, type: String })
  evaluationCycleId!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  majorCode!: string;

  @Prop({ default: null, index: true, trim: true, type: String, uppercase: true })
  programCode!: string | null;

  @Prop({ default: 'DRAFT', enum: [...APPLICATION_STATUSES], index: true, required: true })
  status!: ApplicationStatus;

  @Prop({ default: '0', type: SchemaTypes.Decimal128 })
  totalScore!: Types.Decimal128;

  @Prop({ default: null, type: Date })
  submittedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;

  __v!: number;
}

export type ApplicationDocument = HydratedDocument<ApplicationEntity>;
export const ApplicationSchema = SchemaFactory.createForClass(ApplicationEntity);
ApplicationSchema.index({ evaluationCycleId: 1, studentId: 1 }, { unique: true });
