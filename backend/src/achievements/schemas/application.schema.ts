import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { CriterionScoreBreakdownRow } from '../../scoring/scoring.types';

export const APPLICATION_STATUSES = [
  'DRAFT',
  'PENDING',
  'NEEDS_SUPPLEMENT',
  'APPROVED',
  'REJECTED',
  // Legacy persisted values are retained for migration/rollback compatibility.
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface ApplicationDecisionEffect {
  enrollmentId: string;
  classId: string | null;
  beforeStatus: 'ACTIVE' | 'COMPLETED' | 'REMOVED' | null;
  afterStatus: 'ACTIVE' | 'COMPLETED' | 'REMOVED';
  progressionDecision: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED' | null;
  appliedAt: Date;
}

export const ATTACHED_ACHIEVEMENT_REVIEW_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
] as const;
export type AttachedAchievementReviewStatus = (typeof ATTACHED_ACHIEVEMENT_REVIEW_STATUSES)[number];

@Schema({ _id: false })
export class AttachedAchievement {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  sourceAchievementId!: string;

  @Prop({ required: true, trim: true, uppercase: true, type: String })
  criterionCode!: string;

  @Prop({ default: {}, required: true, type: Object })
  achievementSnapshot!: Record<string, unknown>;

  @Prop({
    default: 'PENDING',
    enum: [...ATTACHED_ACHIEVEMENT_REVIEW_STATUSES],
    required: true,
    type: String,
  })
  reviewStatus!: AttachedAchievementReviewStatus;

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

  @Prop({ default: () => new Date(), type: Date })
  createdAt!: Date;
}

export const AttachedAchievementSchema = SchemaFactory.createForClass(AttachedAchievement);

@Schema({ collection: 'applications', timestamps: true, versionKey: false })
export class ApplicationEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  studentId!: string;

  @Prop({ ref: 'EvaluationCycleEntity', required: true, type: String })
  evaluationCycleId!: string;

  /**
   * Enrollment the mandatory roster row was created from. Null for admission
   * applications, which have no enrollment before an approval decision.
   */
  @Prop({ default: null, index: true, type: String })
  enrollmentId!: string | null;

  /**
   * Evaluation round of this application inside one cycle. Re-applying after a
   * rejection creates a new record with the next number instead of reopening the
   * rejected one, so the current attempt is always the highest number.
   */
  @Prop({ default: 1, min: 1, required: true, type: Number })
  attemptNumber!: number;

  /** Application this record was copied from, when it is a re-application. */
  @Prop({ default: null, type: String })
  sourceApplicationId!: string | null;

  @Prop({
    default: 'DRAFT',
    enum: [...APPLICATION_STATUSES],
    index: true,
    required: true,
    type: String,
  })
  status!: ApplicationStatus;

  @Prop({ default: null, enum: ['CLASS_ASSIGNED', 'CONTINUED', 'COMPLETED'], type: String })
  outcomeStatus!: 'CLASS_ASSIGNED' | 'CONTINUED' | 'COMPLETED' | null;

  /**
   * totalScore: Decimal128 persistence, DTO/response luôn number qua mapper
   * (`fromDecimal128`/`toDecimal128`). Không đổi type persistence để không break DB.
   */
  @Prop({ default: '0', type: SchemaTypes.Decimal128 })
  totalScore!: Types.Decimal128;

  @Prop({ default: null, min: 1, type: Number })
  rank!: number | null;

  @Prop({ default: {}, type: Object })
  studentProfileSnapshot!: Record<string, unknown>;

  @Prop({ default: null, type: Object })
  applicationForm!: Record<string, unknown> | null;

  @Prop({ default: null, type: Object })
  studyPlan!: Record<string, unknown> | null;

  @Prop({ default: null, ref: 'FileEntity', type: String })
  applicationPdfFileId!: string | null;

  @Prop({ default: 'ONLINE', enum: ['ONLINE', 'PAPER'], type: String })
  submissionMethod!: 'ONLINE' | 'PAPER';

  @Prop({ default: null, type: String })
  paperFormFileId!: string | null;

  @Prop({ default: null, type: Date })
  paperReceivedAt!: Date | null;

  @Prop({ default: null, type: String })
  recordedByUserId!: string | null;

  @Prop({ default: null, type: String })
  scoringRuleSetVersionId!: string | null;

  @Prop({ default: false, type: Boolean })
  requiresCriteriaResubmission!: boolean;

  @Prop({ default: [], type: [Object] })
  scoreBreakdown!: CriterionScoreBreakdownRow[];

  @Prop({ default: null, trim: true, type: String })
  decisionReason!: string | null;

  @Prop({ default: null, type: Object })
  decisionEffect!: ApplicationDecisionEffect | null;

  @Prop({ default: null, trim: true, type: String })
  currentStepId!: string | null;

  @Prop({ default: null, type: Date })
  lastSavedAt!: Date | null;

  @Prop({ default: null, type: Date })
  submittedAt!: Date | null;

  /**
   * Số lần sinh viên sửa hồ sơ ĐÃ nộp rồi nộp lại (kể cả nộp lại bổ sung).
   * Nộp lần đầu luôn là 0; giảng viên dùng cờ này để hiện nhãn "Nộp lại".
   */
  @Prop({ default: 0, min: 0, type: Number })
  resubmitCount!: number;

  /** Lần nộp lại gần nhất (null khi chưa từng nộp lại). */
  @Prop({ default: null, type: Date })
  lastResubmittedAt!: Date | null;

  /**
   * Tăng đúng một lần khi nộp thành công; không tăng khi lưu nháp hoặc duyệt.
   * Client gửi `expectedSubmissionRevision` để chống ghi đè bản mới.
   */
  @Prop({ default: 0, min: 0, type: Number })
  submissionRevision!: number;

  /**
   * Tăng khi kết quả duyệt thay đổi; dùng chống ghi đè giữa nhiều GV hoặc khi
   * chốt kết quả (`expectedReviewRevision`).
   */
  @Prop({ default: 0, min: 0, type: Number })
  reviewRevision!: number;

  /** Chống tab sinh viên cũ ghi đè bản nháp mới (`expectedDraftRevision`). */
  @Prop({ default: 0, min: 0, type: Number })
  draftRevision!: number;

  /**
   * Selection nháp độc lập với bản đã nộp. `application_achievements` giữ bản
   * đã nộp hiện hành để lưu nháp không hủy quyết định và không thay đổi dữ
   * liệu giảng viên đang xem.
   */
  @Prop({ default: null, type: Object })
  draftSelections!: Array<{ achievementIds: string[]; criterionCode: string }> | null;

  @Prop({ default: null, type: Object })
  draftApplicationForm!: Record<string, unknown> | null;

  @Prop({ default: null, type: Date })
  publishedAt!: Date | null;

  @Prop({ type: [AttachedAchievementSchema], default: undefined })
  attachedAchievements?: AttachedAchievement[];

  @Prop({ type: Date, default: null })
  attachedAchievementsMigratedAt?: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ApplicationDocument = HydratedDocument<ApplicationEntity>;
export const ApplicationSchema = SchemaFactory.createForClass(ApplicationEntity);
ApplicationSchema.index(
  { evaluationCycleId: 1, studentId: 1, attemptNumber: -1 },
  { unique: true },
);
// Server-side filtering + sorting + keyset pagination cho danh sách hồ sơ
// reviewer: lọc theo (cycle, status, submissionMethod) rồi sort ổn định kèm
// _id tie-breaker để record không bị trùng/mất giữa các trang.
ApplicationSchema.index({
  evaluationCycleId: 1,
  status: 1,
  submissionMethod: 1,
  submittedAt: -1,
  _id: -1,
});
ApplicationSchema.index({
  evaluationCycleId: 1,
  status: 1,
  submissionMethod: 1,
  totalScore: -1,
  _id: -1,
});
// Lọc thô (cycle/status/method) + sort theo status + _id tie-breaker cho
// keyset pagination khi sortBy=status.
ApplicationSchema.index({
  evaluationCycleId: 1,
  status: 1,
  submissionMethod: 1,
  _id: 1,
});
ApplicationSchema.index({ evaluationCycleId: 1, studentId: 1, status: 1 });
ApplicationSchema.index({ 'attachedAchievements.sourceAchievementId': 1, status: 1 });

/**
 * Checks whether an application has been explicitly migrated to embedded attachedAchievements.
 * Differentiates unmigrated applications from applications with an intentional empty attachedAchievements array.
 */
export function isApplicationAchievementsMigrated(
  app?: {
    attachedAchievementsMigratedAt?: Date | null;
    attachedAchievements?: unknown;
  } | null,
): boolean {
  return Boolean(
    app?.attachedAchievementsMigratedAt !== null &&
    app?.attachedAchievementsMigratedAt !== undefined &&
    Array.isArray(app?.attachedAchievements),
  );
}
