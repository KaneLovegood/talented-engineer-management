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

  @Prop({ required: true, trim: true, type: String })
  documentType!: string;

  @Prop({ default: null, max: 4, min: 0, type: Number })
  slot!: number | null;

  @Prop({
    default: 'PENDING',
    enum: ['PENDING', 'VERIFIED', 'REJECTED'],
    required: true,
    type: String,
  })
  verificationStatus!: 'PENDING' | 'VERIFIED' | 'REJECTED';

  @Prop({ default: null, index: true, type: Date })
  deletedAt!: Date | null;
}

export type AchievementFileDocument = HydratedDocument<AchievementFileEntity>;
export const AchievementFileSchema = SchemaFactory.createForClass(AchievementFileEntity);
AchievementFileSchema.index({ achievementId: 1, fileId: 1 }, { unique: true });
AchievementFileSchema.index({ achievementId: 1, deletedAt: 1 });
AchievementFileSchema.index(
  { achievementId: 1, slot: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null, slot: { $type: 'number' } } },
);
