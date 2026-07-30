import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { ACHIEVEMENT_STATUSES, type AchievementStatus } from '../achievement.types';

@Schema({ collection: 'achievement_histories', versionKey: false })
export class AchievementHistoryEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, ref: 'StudentAchievementEntity', required: true, type: String })
  achievementId!: string;

  @Prop({ required: true, type: String })
  actorId!: string;

  @Prop({ enum: ['CREATE', 'UPDATE', 'SUBMIT', 'DELETE', 'REVIEW'], required: true })
  action!: 'CREATE' | 'UPDATE' | 'SUBMIT' | 'DELETE' | 'REVIEW';

  @Prop({ default: null, enum: [...ACHIEVEMENT_STATUSES, null], type: String })
  previousStatus!: AchievementStatus | null;

  @Prop({ default: null, enum: [...ACHIEVEMENT_STATUSES, null], type: String })
  newStatus!: AchievementStatus | null;

  @Prop({ default: null, trim: true, type: String })
  reason!: string | null;

  @Prop({ default: Date.now, index: true, required: true })
  timestamp!: Date;
}

export type AchievementHistoryDocument = HydratedDocument<AchievementHistoryEntity>;
export const AchievementHistorySchema = SchemaFactory.createForClass(AchievementHistoryEntity);
