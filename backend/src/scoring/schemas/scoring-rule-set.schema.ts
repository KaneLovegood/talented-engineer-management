import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'scoring_rule_sets', timestamps: true, versionKey: false })
export class ScoringRuleSetEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, trim: true, type: String })
  programId!: string;

  @Prop({ index: true, required: true, type: String })
  ownerMajorHeadId!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: '', trim: true })
  description!: string;

  @Prop({ default: true, index: true, required: true, type: Boolean })
  isActive!: boolean;

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isSystemTemplate!: boolean;

  @Prop({ default: null, index: true, trim: true, type: String, uppercase: true })
  templateCode!: string | null;

  @Prop({
    default: null,
    enum: ['ADMISSION', 'PROMOTION', 'COMPLETION'],
    index: true,
    type: String,
  })
  templateKind!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ScoringRuleSetDocument = HydratedDocument<ScoringRuleSetEntity>;
export const ScoringRuleSetSchema = SchemaFactory.createForClass(ScoringRuleSetEntity);
ScoringRuleSetSchema.index({ ownerMajorHeadId: 1, programId: 1, name: 1 }, { unique: true });
ScoringRuleSetSchema.index(
  { templateCode: 1 },
  { unique: true, partialFilterExpression: { isSystemTemplate: true } },
);
