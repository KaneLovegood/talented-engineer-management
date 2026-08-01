import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ _id: false, versionKey: false })
export class AchievementReviewHistoryEntity {
  @Prop({ required: true, type: String })
  reviewerId!: string;

  @Prop({
    enum: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'],
    required: true,
  })
  reviewerRole!: 'MAJOR_HEAD' | 'KSTN_PROGRAM_COORDINATOR';

  @Prop({
    enum: ['APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'],
    required: true,
  })
  decision!: 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';

  @Prop({ default: '', type: String, trim: true })
  comment!: string;

  @Prop({ default: Date.now, required: true, type: Date })
  reviewedAt!: Date;
}

const AchievementReviewHistorySchema =
  SchemaFactory.createForClass(AchievementReviewHistoryEntity);

@Schema({ collection: 'application_achievements', timestamps: { createdAt: true, updatedAt: false }, versionKey: false })
export class ApplicationAchievementEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, ref: 'ApplicationEntity', required: true, type: String })
  applicationId!: string;

  @Prop({ index: true, ref: 'StudentAchievementEntity', required: true, type: String })
  sourceAchievementId!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  criterionCode!: string;

  @Prop({ default: {}, required: true, type: Object })
  achievementSnapshot!: Record<string, unknown>;

  @Prop({
    default: 'PENDING',
    enum: ['PENDING', 'APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'],
    required: true,
  })
  reviewStatus!: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';

  @Prop({ default: [], type: [AchievementReviewHistorySchema] })
  reviewHistory!: AchievementReviewHistoryEntity[];

  createdAt!: Date;
}

export type ApplicationAchievementDocument = HydratedDocument<ApplicationAchievementEntity>;
export const ApplicationAchievementSchema = SchemaFactory.createForClass(ApplicationAchievementEntity);
ApplicationAchievementSchema.index(
  { applicationId: 1, criterionCode: 1, sourceAchievementId: 1 },
  { unique: true },
);
