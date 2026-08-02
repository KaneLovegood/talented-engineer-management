import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'achievement_files', timestamps: true, versionKey: false })
export class AchievementFileEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, ref: 'StudentAchievementEntity', required: true, type: String })
  achievementId!: string;

  @Prop({ ref: 'FileEntity', required: true, type: String })
  fileId!: string;

  @Prop({ required: true, trim: true })
  documentType!: string;

  @Prop({
    default: 'PENDING',
    enum: ['PENDING', 'VERIFIED', 'REJECTED'],
    required: true,
  })
  verificationStatus!: 'PENDING' | 'VERIFIED' | 'REJECTED';
}

export type AchievementFileDocument = HydratedDocument<AchievementFileEntity>;
export const AchievementFileSchema = SchemaFactory.createForClass(AchievementFileEntity);
AchievementFileSchema.index({ achievementId: 1, fileId: 1 }, { unique: true });
