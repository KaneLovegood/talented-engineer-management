import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export const CRITERIA_VALIDATION_STATUSES = ['VALID', 'BLOCKED'] as const;
export type CriteriaValidationStatus = (typeof CRITERIA_VALIDATION_STATUSES)[number];

export const CRITERION_GROUPS = ['MANDATORY', 'PRIORITY'] as const;
export type CriterionGroup = (typeof CRITERION_GROUPS)[number];

export const CRITERION_RULE_STATUSES = ['CONFIRMED', 'OPEN'] as const;
export type CriterionRuleStatus = (typeof CRITERION_RULE_STATUSES)[number];

@Schema({ _id: false, versionKey: false })
export class CriteriaItemEntity {
  @Prop({ required: true, trim: true, uppercase: true })
  code!: string;

  @Prop({ enum: [...CRITERION_GROUPS], required: true })
  group!: CriterionGroup;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, trim: true })
  condition!: string;

  @Prop({ required: true, trim: true })
  pointsDescription!: string;

  @Prop({ required: true, trim: true })
  evidence!: string;

  @Prop({ required: true, trim: true, uppercase: true })
  ruleType!: string;

  @Prop({ enum: [...CRITERION_RULE_STATUSES], required: true })
  status!: CriterionRuleStatus;

  @Prop({ trim: true })
  note?: string;
}

export const CriteriaItemSchema = SchemaFactory.createForClass(CriteriaItemEntity);

@Schema({ collection: 'scoring_rule_versions', timestamps: true, versionKey: false })
export class CriteriaProfileEntity {
  @Prop({ required: true, trim: true, uppercase: true })
  code!: string;

  @Prop({ required: true, trim: true })
  versionCode!: string;

  @Prop({ required: true, trim: true })
  title!: string;

  @Prop({ min: 1, required: true })
  universityYear!: number;

  @Prop({ required: true, trim: true })
  summary!: string;

  @Prop({ min: 1, required: true })
  criterionCount!: number;

  @Prop({ enum: [...CRITERIA_VALIDATION_STATUSES], required: true })
  validationStatus!: CriteriaValidationStatus;

  @Prop({ default: [], type: [String] })
  unresolvedQuestions!: string[];

  @Prop({ default: [], type: [String] })
  policies!: string[];

  @Prop({ default: [], type: [CriteriaItemSchema] })
  items!: CriteriaItemEntity[];

  @Prop({ default: true, required: true })
  isActive!: boolean;
}

export type CriteriaProfileDocument = HydratedDocument<CriteriaProfileEntity>;
export const CriteriaProfileSchema = SchemaFactory.createForClass(CriteriaProfileEntity);
CriteriaProfileSchema.index({ code: 1, versionCode: 1 }, { unique: true });
