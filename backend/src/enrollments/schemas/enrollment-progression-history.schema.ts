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

  @Prop({ required: true, type: String })
  decision!: 'PROMOTED' | 'COMPLETED';

  @Prop({ required: true, type: Date })
  effectiveAt!: Date;

  @Prop({ index: true, required: true, type: String })
  enrollmentId!: string;

  @Prop({ index: true, required: true, type: String })
  evaluationCycleId!: string;

  @Prop({ min: 1, required: true, type: Number })
  fromKstnYear!: number;

  @Prop({ min: 1, required: true, type: Number })
  toKstnYear!: number;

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
