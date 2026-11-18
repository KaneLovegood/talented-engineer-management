import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({
  collection: 'enrollment_progression_history',
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
})
export class EnrollmentProgressionHistoryEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  decidedByUserId!: string;

  @Prop({ enum: ['PROMOTED', 'RETAINED', 'COMPLETED', 'REMOVED'], required: true, type: String })
  decision!: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED';

  @Prop({ required: true, type: Date })
  effectiveAt!: Date;

  @Prop({ index: true, required: true, type: String })
  enrollmentId!: string;

  @Prop({ index: true, required: true, type: String })
  evaluationCycleId!: string;

  /** @deprecated Historical data only. Reviews no longer change the KSTN year. */
  @Prop({ default: null, min: 1, type: Number })
  fromKstnYear!: number | null;

  /** @deprecated Historical data only. Reviews no longer change the KSTN year. */
  @Prop({ default: null, min: 1, type: Number })
  toKstnYear!: number | null;

  createdAt!: Date;
}

export type EnrollmentProgressionHistoryDocument =
  HydratedDocument<EnrollmentProgressionHistoryEntity>;
export const EnrollmentProgressionHistorySchema = SchemaFactory.createForClass(
  EnrollmentProgressionHistoryEntity,
);
EnrollmentProgressionHistorySchema.index(
  { enrollmentId: 1, evaluationCycleId: 1, decision: 1 },
  { unique: true },
);
