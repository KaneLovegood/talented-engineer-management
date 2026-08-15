import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({
  collection: 'achievement_intake_batches',
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  versionKey: false,
})
export class AchievementIntakeBatchEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  ownerId!: string;

  @Prop({ max: 10, min: 1, required: true, type: Number })
  totalItems!: number;

  createdAt!: Date;
  updatedAt!: Date;
}

export type AchievementIntakeBatchDocument = HydratedDocument<AchievementIntakeBatchEntity>;
export const AchievementIntakeBatchSchema = SchemaFactory.createForClass(
  AchievementIntakeBatchEntity,
);
AchievementIntakeBatchSchema.index({ ownerId: 1, createdAt: -1 });
