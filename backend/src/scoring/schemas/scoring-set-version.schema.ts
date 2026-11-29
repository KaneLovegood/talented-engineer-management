import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AchievementAttributeField } from '../../achievements/achievement.types';
import {
  type CriterionFormLayout,
  type CriterionScoringConfig,
  RULE_TYPES,
  type RuleSetVersionStatus,
  type RuleType,
} from '../scoring.types';

@Schema({ _id: false })
export class EmbeddedScoringRule {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ enum: [...RULE_TYPES], required: true, type: String })
  ruleType!: RuleType;

  @Prop({ required: true, trim: true, uppercase: true, type: String })
  metricCode!: string;

  @Prop({ default: null, type: SchemaTypes.Decimal128 })
  minValue!: Types.Decimal128 | null;

  @Prop({ default: null, type: Boolean })
  minInclusive!: boolean | null;

  @Prop({ default: null, type: SchemaTypes.Decimal128 })
  maxValue!: Types.Decimal128 | null;

  @Prop({ default: null, type: Boolean })
  maxInclusive!: boolean | null;

  @Prop({ default: null, trim: true, type: String })
  categoryValue!: string | null;

  @Prop({ required: true, type: SchemaTypes.Decimal128 })
  convertedScore!: Types.Decimal128;

  @Prop({ default: () => new Date(), type: Date })
  createdAt?: Date;
}

export const EmbeddedScoringRuleSchema = SchemaFactory.createForClass(EmbeddedScoringRule);

@Schema({ _id: false })
export class EmbeddedEvaluationCriterion {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, uppercase: true, type: String })
  code!: string;

  @Prop({ default: null, trim: true, type: String, uppercase: true })
  categoryCode!: string | null;

  @Prop({ default: null, trim: true, type: String, uppercase: true })
  criterionTypeCode!: string | null;

  @Prop({ default: null, ref: 'AchievementTypeEntity', type: String })
  achievementTypeId!: string | null;

  @Prop({ default: [], type: [Object] })
  inputSchema!: AchievementAttributeField[];

  @Prop({ default: () => ({ groups: [] }), type: SchemaTypes.Mixed })
  scoring!: CriterionScoringConfig;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  formLayout!: CriterionFormLayout | null;

  @Prop({ default: null, trim: true, uppercase: true, type: String })
  templateCode!: string | null;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  description!: string;

  @Prop({ required: true, type: SchemaTypes.Decimal128 })
  maxScore!: Types.Decimal128;

  @Prop({ default: '1.0', required: true, type: SchemaTypes.Decimal128 })
  weight!: Types.Decimal128;

  @Prop({ default: false, required: true, type: Boolean })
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

  @Prop({ default: null, type: String })
  rulesContentHash!: string | null;

  @Prop({ default: null, type: String })
  rulesSourceCriterionId!: string | null;

  @Prop({ default: [], type: [EmbeddedScoringRuleSchema] })
  rules!: EmbeddedScoringRule[];

  @Prop({ default: () => new Date(), type: Date })
  createdAt!: Date;

  @Prop({ default: () => new Date(), type: Date })
  updatedAt!: Date;
}

export const EmbeddedEvaluationCriterionSchema = SchemaFactory.createForClass(
  EmbeddedEvaluationCriterion,
);

/** Convenience alias used across achievements/cycles/scoring after embedding criteria into versions. */
export type VersionCriterionRecord = EmbeddedEvaluationCriterion & {
  scoringRuleSetVersionId: string;
};

export function getVersionCriteria(
  version: { _id?: string; criteria?: EmbeddedEvaluationCriterion[] | null } | null | undefined,
): VersionCriterionRecord[] {
  if (!version || !Array.isArray(version.criteria)) {
    return [];
  }
  const versionId = String(version._id ?? '');
  return version.criteria.map((criterion) => ({
    ...criterion,
    scoringRuleSetVersionId: versionId,
  }));
}

@Schema({ collection: 'scoring_set_versions', timestamps: true, versionKey: false })
export class ScoringRuleSetVersionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ ref: 'ScoringRuleSetEntity', required: true, type: String })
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

  @Prop({ default: false, type: Boolean })
  editingForActiveCycles!: boolean;

  @Prop({
    default: 'SUBMITTED_ONLY',
    enum: ['LEGACY', 'SUBMITTED_ONLY'],
    index: true,
    required: false,
    type: String,
  })
  scoringPolicy?: 'LEGACY' | 'SUBMITTED_ONLY';

  /** Embedded criteria (with their scoring rules) for this immutable version snapshot. */
  @Prop({ default: [], type: [EmbeddedEvaluationCriterionSchema] })
  criteria!: EmbeddedEvaluationCriterion[];

  /** Application form template snapshot scoped to this version. */
  @Prop({ default: null, type: Object })
  applicationFormTemplate?: Record<string, unknown> | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ScoringRuleSetVersionDocument = HydratedDocument<ScoringRuleSetVersionEntity>;
export const ScoringRuleSetVersionSchema = SchemaFactory.createForClass(
  ScoringRuleSetVersionEntity,
);
ScoringRuleSetVersionSchema.index({ scoringRuleSetId: 1, versionNumber: 1 }, { unique: true });
ScoringRuleSetVersionSchema.index({ 'criteria._id': 1 });
ScoringRuleSetVersionSchema.index({ 'criteria.rulesSourceCriterionId': 1 }, { sparse: true });
