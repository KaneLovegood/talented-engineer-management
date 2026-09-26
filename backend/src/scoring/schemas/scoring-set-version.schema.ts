import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { RuleSetVersionStatus } from '../scoring.types';

@Schema({ collection: 'scoring_set_versions', timestamps: true, versionKey: false })
export class ScoringRuleSetVersionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, ref: 'ScoringRuleSetEntity', required: true, type: String })
  scoringRuleSetId!: string;

  @Prop({ min: 1, required: true })
  versionNumber!: number;

  @Prop({
    default: 'DRAFT',
    enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
    index: true,
    required: true,
    type: String,
  })
  status!: RuleSetVersionStatus;

  @Prop({ default: null, type: Date })
  publishedAt!: Date | null;

  @Prop({ default: null, index: true, type: Date })
  archivedAt!: Date | null;

  @Prop({ default: true, index: true, type: Boolean })
  isActive!: boolean;

  @Prop({
    default: 'SUBMITTED_ONLY',
    enum: ['LEGACY', 'SUBMITTED_ONLY'],
    index: true,
    required: false,
    type: String,
  })
  scoringPolicy?: 'LEGACY' | 'SUBMITTED_ONLY';

  createdAt!: Date;
  updatedAt!: Date;
}

export type ScoringRuleSetVersionDocument = HydratedDocument<ScoringRuleSetVersionEntity>;
export const ScoringRuleSetVersionSchema = SchemaFactory.createForClass(
  ScoringRuleSetVersionEntity,
);
ScoringRuleSetVersionSchema.index({ scoringRuleSetId: 1, versionNumber: 1 }, { unique: true });
