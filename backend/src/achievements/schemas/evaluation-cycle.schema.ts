import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'evaluation_cycles', timestamps: true, versionKey: false })
export class EvaluationCycleEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ index: true, required: true, type: String })
  programId!: string;

  @Prop({ required: true, trim: true })
  academicYear!: string;

  @Prop({ enum: ['ADMISSION', 'PROMOTION', 'COMPLETION'], required: true })
  type!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @Prop({ index: true, ref: 'CriteriaProfileEntity', required: true, type: Types.ObjectId })
  criteriaProfileId!: Types.ObjectId;

  @Prop({ index: true, required: true, type: String })
  scoringRuleSetVersionId!: string;

  @Prop({ min: 1, required: true })
  eligibleUniversityYear!: number;

  @Prop({ default: null, min: 1, type: Number })
  sourceKstnYear!: number | null;

  @Prop({ default: null, min: 1, type: Number })
  targetKstnYear!: number | null;

  @Prop({ default: null, min: 1, type: Number })
  quota!: number | null;

  @Prop({ required: true })
  applicationStartAt!: Date;

  @Prop({ index: true, required: true })
  applicationEndAt!: Date;

  @Prop({ required: true })
  reviewStartAt!: Date;

  @Prop({ required: true })
  reviewEndAt!: Date;

  @Prop({
    enum: [
      'DRAFT',
      'SCHEDULED',
      'OPEN',
      'CLOSED',
      'UNDER_REVIEW',
      'RESULT_READY',
      'PUBLISHED',
      'CANCELLED',
    ],
    index: true,
    required: true,
  })
  status!:
    | 'DRAFT'
    | 'SCHEDULED'
    | 'OPEN'
    | 'CLOSED'
    | 'UNDER_REVIEW'
    | 'RESULT_READY'
    | 'PUBLISHED'
    | 'CANCELLED';

  @Prop({ default: null, type: Date })
  publishedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type EvaluationCycleDocument = HydratedDocument<EvaluationCycleEntity>;
export const EvaluationCycleSchema = SchemaFactory.createForClass(EvaluationCycleEntity);
EvaluationCycleSchema.index({ programId: 1, academicYear: 1, type: 1 });
