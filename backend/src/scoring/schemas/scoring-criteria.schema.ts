import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AchievementAttributeField } from '../../achievements/achievement.types';
import type { CriterionFormLayout, CriterionScoringConfig } from '../scoring.types';

@Schema({ collection: 'scoring_criteria', timestamps: true, versionKey: false })
export class EvaluationCriterionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, ref: 'ScoringRuleSetVersionEntity', required: true, type: String })
  scoringRuleSetVersionId!: string;

  @Prop({ required: true, trim: true, uppercase: true })
  code!: string;

  @Prop({ default: null, index: true, trim: true, type: String, uppercase: true })
  categoryCode!: string | null;

  @Prop({ default: null, index: true, trim: true, type: String, uppercase: true })
  criterionTypeCode!: string | null;

  @Prop({ default: null, index: true, ref: 'AchievementTypeEntity', type: String })
  achievementTypeId!: string | null;

  @Prop({ default: [], type: [Object] })
  inputSchema!: AchievementAttributeField[];

  @Prop({ default: () => ({ groups: [] }), type: SchemaTypes.Mixed })
  scoring!: CriterionScoringConfig;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  formLayout!: CriterionFormLayout | null;

  @Prop({ default: null, index: true, trim: true, uppercase: true, type: String })
  templateCode!: string | null;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: '', trim: true })
  description!: string;

  @Prop({ required: true, type: SchemaTypes.Decimal128 })
  maxScore!: Types.Decimal128;

  @Prop({ default: '1.0', required: true, type: SchemaTypes.Decimal128 })
  weight!: Types.Decimal128;

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isMandatory!: boolean;

  @Prop({ default: false, type: Boolean })
  allowMultipleEvidence?: boolean;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  gpaConfig!: {
    scale: 4 | 10;
    minimumGpa: number;
    maximumGpa: number;
    gpaIncrement: number;
    baseScore: number;
    /** @deprecated Legacy alias, use `scorePerIncrement`. */
    pointsPerIncrement?: number;
    /** Canonical alias of `pointsPerIncrement`. */
    scorePerIncrement?: number;
  } | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  creditConfig!: {
    minimumPassedCredits: number;
    baseBonusScore: number;
    bonusCreditThreshold?: number;
    additionalBonusScore?: number;
    allowFailedCredits: boolean;
    allowedFailedCredits?: number;
    penaltyPerFailedCredit?: number;
    /** @deprecated Legacy alias, use `scorePerUnit`. */
    pointsPerUnit?: number;
    /** Canonical alias of `pointsPerUnit`. */
    scorePerUnit?: number;
  } | null;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  professionalTrainingConfig!: {
    allowOnline: boolean;
    allowOffline: boolean;
    minimumDurationHours: number;
    baseBonusScore: number;
    additionalBonusDurationHours?: number;
    additionalBonusScore?: number;
  } | null;

  @Prop({ default: null, index: true, type: String })
  rulesContentHash!: string | null;

  @Prop({ default: null, index: true, ref: 'EvaluationCriterionEntity', type: String })
  rulesSourceCriterionId!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type EvaluationCriterionDocument = HydratedDocument<EvaluationCriterionEntity>;
export const EvaluationCriterionSchema = SchemaFactory.createForClass(EvaluationCriterionEntity);
EvaluationCriterionSchema.index({ scoringRuleSetVersionId: 1, code: 1 }, { unique: true });
EvaluationCriterionSchema.index(
  { scoringRuleSetVersionId: 1, criterionTypeCode: 1 },
  {
    unique: true,
    partialFilterExpression: { criterionTypeCode: { $type: 'string' } },
  },
);
