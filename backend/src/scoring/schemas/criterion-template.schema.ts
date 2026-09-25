import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AchievementAttributeField } from '../../achievements/achievement.types';
import type { CriterionFormLayout, CriterionScoringConfig } from '../scoring.types';
import { PublicationScope } from './scoring-set.schema';

@Schema({ collection: 'scoring_criterion_templates', timestamps: true, versionKey: false })
export class CriterionTemplateEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, unique: true, uppercase: true, type: String })
  code!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  description!: string;

  @Prop({ enum: ['ACADEMIC', 'PERSONAL_ACHIEVEMENT', 'OTHER'], required: true, type: String })
  category!: 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER';

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isSystem!: boolean;

  @Prop({ default: PublicationScope.SECTOR, enum: Object.values(PublicationScope), type: String })
  publicationScope!: PublicationScope;

  @Prop({ default: null, index: true, type: String })
  ownerUserId!: string | null;

  @Prop({ default: null, index: true, trim: true, uppercase: true, type: String })
  majorCode!: string | null;

  @Prop({ default: null, index: true, trim: true, uppercase: true, type: String })
  facultyCode!: string | null;

  @Prop({ required: true, type: Number })
  maxScore!: number;

  @Prop({ default: 1, required: true, type: Number })
  weight!: number;

  @Prop({ default: 0, required: true, type: Number })
  fallbackScore!: number;

  @Prop({ default: false, required: true, type: Boolean })
  isMandatory!: boolean;

  @Prop({ default: false, type: Boolean })
  allowMultipleEvidence?: boolean;

  @Prop({ default: [], type: [Object] })
  inputSchema!: AchievementAttributeField[];

  @Prop({ default: () => ({ groups: [] }), type: Object })
  scoring!: CriterionScoringConfig;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  formLayout!: CriterionFormLayout | null;

  @Prop({ default: null, index: true, type: String })
  createdByUserId!: string | null;

  @Prop({ default: null, index: true, type: Date })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type CriterionTemplateDocument = HydratedDocument<CriterionTemplateEntity>;
export const CriterionTemplateSchema = SchemaFactory.createForClass(CriterionTemplateEntity);
CriterionTemplateSchema.index({ deletedAt: 1, isSystem: 1, majorCode: 1, facultyCode: 1 });
