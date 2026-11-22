import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  ACHIEVEMENT_STATUSES,
  type AchievementAttributeField,
  type AchievementStatus,
} from '../achievement.types';

@Schema({ _id: false })
export class StudentAchievementFile {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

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

  @Prop({ default: null, type: Date })
  deletedAt!: Date | null;

  @Prop({ default: () => new Date(), type: Date })
  createdAt?: Date;
}

export const StudentAchievementFileSchema = SchemaFactory.createForClass(StudentAchievementFile);

@Schema({ _id: false })
export class EmbeddedAchievementHistory {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  actorId!: string;

  @Prop({ enum: ['CREATE', 'UPDATE', 'SUBMIT', 'DELETE', 'REVIEW'], required: true, type: String })
  action!: 'CREATE' | 'UPDATE' | 'SUBMIT' | 'DELETE' | 'REVIEW';

  @Prop({ default: null, enum: [...ACHIEVEMENT_STATUSES, null], type: String })
  previousStatus!: AchievementStatus | null;

  @Prop({ default: null, enum: [...ACHIEVEMENT_STATUSES, null], type: String })
  newStatus!: AchievementStatus | null;

  @Prop({ default: null, trim: true, type: String })
  reason!: string | null;

  @Prop({ default: () => new Date(), required: true, type: Date })
  timestamp!: Date;
}

export const EmbeddedAchievementHistorySchema = SchemaFactory.createForClass(
  EmbeddedAchievementHistory,
);

export function getActiveAchievementFiles(
  achievement: { files?: StudentAchievementFile[] | null } | null | undefined,
): StudentAchievementFile[] {
  return (achievement?.files ?? []).filter((file) => !file.deletedAt);
}

@Schema({
  collection: 'student_achievements',
  timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  versionKey: false,
})
export class StudentAchievementEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  studentId!: string;

  /** Missing on legacy records means the item is still in the personal warehouse. */
  @Prop({ default: true, type: Boolean })
  inWarehouse!: boolean;

  @Prop({ default: null, type: String })
  declarationCycleId!: string | null;

  @Prop({ default: null, type: String })
  declarationCriterionCode!: string | null;

  @Prop({ default: null, type: [Object] })
  declarationInputSchema!: AchievementAttributeField[] | null;

  @Prop({ index: true, ref: 'AchievementTypeEntity', required: true, type: String })
  achievementTypeId!: string;

  @Prop({ required: true, trim: true, type: String })
  title!: string;

  @Prop({ required: true, trim: true, type: String })
  issuer!: string;

  @Prop({ required: true, type: Date })
  issuedDate!: Date;

  @Prop({ default: null, type: Number })
  achievementYear?: number | null;

  @Prop({ default: null, type: Number })
  numericValue!: number | null;

  @Prop({ default: null, trim: true, type: String })
  textValue!: string | null;

  @Prop({ default: null, trim: true, type: String })
  level!: string | null;

  @Prop({ default: {}, type: Object })
  attributes!: Record<string, unknown>;

  @Prop({ default: 1, min: 1, required: true, type: Number })
  attributesSchemaVersion!: number;

  @Prop({
    default: 'DRAFT',
    enum: [...ACHIEVEMENT_STATUSES],
    index: true,
    required: true,
    type: String,
  })
  status!: AchievementStatus;

  @Prop({
    default: 'MANUAL',
    enum: ['MANUAL'],
    required: true,
    type: String,
  })
  sourceFlow!: 'MANUAL';

  @Prop({ default: null, type: Date })
  submittedAt!: Date | null;

  @Prop({ default: null, type: String })
  reviewerId!: string | null;

  @Prop({ default: null, trim: true, type: String })
  reviewerComment!: string | null;

  /** Embedded evidence file links (max 5 active slots 0..4 per achievement). */
  @Prop({ default: [], type: [StudentAchievementFileSchema] })
  files!: StudentAchievementFile[];

  /** Embedded lifecycle audit history (replaces `achievement_histories` collection). */
  @Prop({ default: [], type: [EmbeddedAchievementHistorySchema] })
  histories!: EmbeddedAchievementHistory[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type StudentAchievementDocument = HydratedDocument<StudentAchievementEntity>;
export const StudentAchievementSchema = SchemaFactory.createForClass(StudentAchievementEntity);
StudentAchievementSchema.index({ studentId: 1, updatedAt: -1 });
StudentAchievementSchema.index({ studentId: 1, inWarehouse: 1 });
StudentAchievementSchema.index({ 'files.fileId': 1 });
