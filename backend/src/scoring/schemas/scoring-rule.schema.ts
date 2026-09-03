import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { RULE_TYPES, type RuleType } from '../scoring.types';

@Schema({ collection: 'scoring_rules', timestamps: true, versionKey: false })
export class ScoringRuleEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, ref: 'EvaluationCriterionEntity', required: true, type: String })
  evaluationCriterionId!: string;

  @Prop({ enum: [...RULE_TYPES], required: true, type: String })
  ruleType!: RuleType;

  @Prop({ index: true, required: true, trim: true, uppercase: true, type: String })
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
}

export type ScoringRuleDocument = HydratedDocument<ScoringRuleEntity>;
export const ScoringRuleSchema = SchemaFactory.createForClass(ScoringRuleEntity);
