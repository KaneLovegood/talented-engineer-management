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

  @Prop({ required: true, trim: true, unique: true, uppercase: true })
  code!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: '', trim: true })
  description!: string;

  @Prop({ default: [], type: [Object] })
  attributesSchema!: AchievementAttributeField[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type AchievementTypeDocument = HydratedDocument<AchievementTypeEntity>;
export const AchievementTypeSchema = SchemaFactory.createForClass(AchievementTypeEntity);
