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

  @Prop({ default: [], type: [Object] })
  schemas!: Array<{ version: number; fields: AchievementAttributeField[] }>;

  @Prop({ default: 1, min: 1, type: Number })
  currentSchemaVersion!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export type AchievementTypeDocument = HydratedDocument<AchievementTypeEntity>;
export const AchievementTypeSchema = SchemaFactory.createForClass(AchievementTypeEntity);
