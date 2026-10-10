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
    type: String,
  })
  reviewStatus!: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';

  @Prop({ default: null, trim: true, type: String })
  reviewerComment!: string | null;

  /**
   * Hash nội dung khai báo + fileId/checksum đã chuẩn hóa của bản đã nộp hiện
   * hành. Bỏ URL tạm, thứ tự file, trạng thái/nhận xét review, timestamp.
   */
  @Prop({ default: null, type: String })
  contentFingerprint!: string | null;

  /** Dòng đang chờ duyệt lại sau một lần nộp lại (hiển thị nhãn Nộp lại). */
  @Prop({ default: false, type: Boolean })
  isResubmitted!: boolean;

  /** submissionRevision đã làm dòng này chuyển về chờ duyệt. */
  @Prop({ default: null, min: 0, type: Number })
  lastChangedSubmissionRevision!: number | null;

  /** submissionRevision của bản đã được duyệt gần nhất trên dòng này. */
  @Prop({ default: null, min: 0, type: Number })
  reviewedSubmissionRevision!: number | null;

  createdAt!: Date;
}

export type ApplicationAchievementDocument = HydratedDocument<ApplicationAchievementEntity>;
export const ApplicationAchievementSchema = SchemaFactory.createForClass(
  ApplicationAchievementEntity,
);
ApplicationAchievementSchema.index(
  { applicationId: 1, criterionCode: 1, sourceAchievementId: 1 },
  { unique: true },
);
// Lọc/minh chứng theo tiêu chí khi sort theo criterion (không dùng skip/offset).
ApplicationAchievementSchema.index({ criterionCode: 1, applicationId: 1 });
// Truy vấn links theo (tiêu chí, trạng thái review) phục vụ lọc server-side
// theo từng tiêu chí (resolve tập hồ sơ khớp trước khi phân trang keyset).
ApplicationAchievementSchema.index({ criterionCode: 1, reviewStatus: 1, applicationId: 1 });
