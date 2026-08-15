import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  EXTRACTION_JOB_STATUSES,
  type ExtractionError,
  type ExtractionJobStatus,
} from '../extraction.types';

@Schema({ collection: 'extraction_jobs', timestamps: true, versionKey: false })
export class ExtractionJobEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  ownerId!: string;

  @Prop({ index: true, required: true, type: String })
  fileId!: string;

  @Prop({ default: null, index: true, type: String })
  batchId!: string | null;

  @Prop({ required: true, trim: true, type: String })
  idempotencyKey!: string;

  @Prop({ default: 'QUEUED', enum: [...EXTRACTION_JOB_STATUSES], required: true })
  status!: ExtractionJobStatus;

  @Prop({ default: 0, max: 100, min: -100, type: Number })
  priority!: number;

  @Prop({ default: 0, min: 0, type: Number })
  attemptCount!: number;

  @Prop({ default: new Date(0), required: true, type: Date })
  nextAttemptAt!: Date;

  @Prop({ default: null, type: String })
  workerId!: string | null;

  @Prop({ default: null, select: false, type: String })
  leaseToken!: string | null;

  @Prop({ default: 0, min: 0, type: Number })
  leaseVersion!: number;

  @Prop({ default: null, type: Date })
  leasedUntil!: Date | null;

  @Prop({ default: null, type: Date })
  heartbeatAt!: Date | null;

  @Prop({ default: null, type: Date })
  startedAt!: Date | null;

  @Prop({ default: null, type: Date })
  completedAt!: Date | null;

  @Prop({ default: null, type: Date })
  failedAt!: Date | null;

  @Prop({ default: null, type: Date })
  lastRecoveryAt!: Date | null;

  @Prop({ default: null, type: Date })
  cancelRequestedAt!: Date | null;

  @Prop({ default: null, type: Date })
  expiresAt!: Date | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  error!: ExtractionError | null;

  @Prop({ default: null, index: true, type: String })
  confirmedAchievementId!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ExtractionJobDocument = HydratedDocument<ExtractionJobEntity>;
export const ExtractionJobSchema = SchemaFactory.createForClass(ExtractionJobEntity);
ExtractionJobSchema.index({ status: 1, nextAttemptAt: 1, priority: -1, createdAt: 1 });
ExtractionJobSchema.index({ status: 1, leasedUntil: 1 });
ExtractionJobSchema.index({ batchId: 1, createdAt: 1 });
ExtractionJobSchema.index(
  { ownerId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['QUEUED', 'PROCESSING', 'RETRY_SCHEDULED', 'COMPLETED', 'NEEDS_REVIEW'] },
    },
  },
);
ExtractionJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
