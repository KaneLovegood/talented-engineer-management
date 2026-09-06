import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({
  collection: 'application_achievements',
  timestamps: { createdAt: true, updatedAt: false },
  versionKey: false,
})
export class ApplicationAchievementEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, ref: 'ApplicationEntity', required: true, type: String })
  applicationId!: string;

  @Prop({ default: null, index: true, ref: 'StudentAchievementEntity', type: String })
  sourceAchievementId!: string | null;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  criterionCode!: string;

  @Prop({ default: {}, required: true, type: Object })
  achievementSnapshot!: Record<string, unknown>;

  @Prop({
    default: 'PENDING',
    enum: ['PENDING', 'APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'],
    required: true,
    type: String,
  })
  reviewStatus!: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';

  @Prop({ default: null, trim: true, type: String })
  reviewerComment!: string | null;

  @Prop({ default: [], type: [Object] })
  manualScores!: Array<{ fieldKey: string; score: number; comment?: string }>;

  createdAt!: Date;
}

export type ApplicationAchievementDocument = HydratedDocument<ApplicationAchievementEntity>;
export const ApplicationAchievementSchema = SchemaFactory.createForClass(
  ApplicationAchievementEntity,
);
ApplicationAchievementSchema.index(
  { applicationId: 1, criterionCode: 1, sourceAchievementId: 1 },
  { unique: true, partialFilterExpression: { sourceAchievementId: { $type: 'string' } } },
);
