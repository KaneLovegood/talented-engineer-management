import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AchievementAttributeField } from '../achievement.types';

@Schema({
  collection: 'achievement_types',
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  versionKey: false,
})
export class AchievementTypeEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, unique: true, uppercase: true, type: String })
  code!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  description!: string;

  @Prop({
    default: 'STANDARD',
    enum: ['STANDARD', 'LANGUAGE_CERTIFICATE', 'PORTFOLIO', 'COMPETITION'],
    type: String,
  })
  configurationType!: string;

  @Prop({ default: [], type: [String] })
  classificationAliases!: string[];

  @Prop({ default: [], type: [Object] })
  attributesSchema!: AchievementAttributeField[];

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isCriterionLocal!: boolean;

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isCriterionDefinition!: boolean;

  @Prop({ default: null, enum: ['SECTOR', 'DEPARTMENT', 'SCHOOL_WIDE'], index: true, type: String })
  publicationScope!: 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE' | null;

  @Prop({ default: null, index: true, trim: true, uppercase: true, type: String })
  majorCode!: string | null;

  @Prop({ default: null, index: true, trim: true, uppercase: true, type: String })
  facultyCode!: string | null;

  @Prop({ default: null, index: true, type: String })
  createdByUserId!: string | null;

  @Prop({ default: [], type: [Object] })
  schemas!: Array<{ version: number; fields: AchievementAttributeField[] }>;

  @Prop({ default: 1, min: 1, type: Number })
  currentSchemaVersion!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export type AchievementTypeDocument = HydratedDocument<AchievementTypeEntity>;
export const AchievementTypeSchema = SchemaFactory.createForClass(AchievementTypeEntity);
AchievementTypeSchema.index({
  isCriterionDefinition: 1,
  publicationScope: 1,
  majorCode: 1,
  facultyCode: 1,
});
