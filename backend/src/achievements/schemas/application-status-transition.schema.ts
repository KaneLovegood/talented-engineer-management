import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const APPLICATION_TRANSITION_ACTIONS = [
  'BASELINE',
  'DECISION',
  'CONFIRM_OUTCOME',
  'UNASSIGN_CLASS',
  'UNDO',
] as const;
export type ApplicationTransitionAction = (typeof APPLICATION_TRANSITION_ACTIONS)[number];

/**
 * Lịch sử chuyển trạng thái có thứ tự của hồ sơ, phục vụ nút hoàn tác.
 *
 * - Mỗi bước xử lý của cán bộ có thay đổi trạng thái hồ sơ ghi một bản ghi,
 *   kèm snapshot đủ để khôi phục (kết quả, điểm, enrollment, progression).
 * - Hoàn tác tạo bản ghi mới (action UNDO) tham chiếu thao tác gốc qua
 *   revertsTransitionId và đánh dấu bản gốc revertedByTransitionId; không xóa
 *   lịch sử.
 * - BASELINE là mốc khởi đầu đã biết cho dữ liệu cũ, không thuộc chuỗi hoàn tác.
 */
@Schema({ collection: 'application_status_transitions', timestamps: true, versionKey: false })
export class ApplicationStatusTransitionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  applicationId!: string;

  @Prop({ enum: [...APPLICATION_TRANSITION_ACTIONS], index: true, required: true, type: String })
  action!: ApplicationTransitionAction;

  @Prop({ default: null, index: true, type: String })
  actorUserId!: string | null;

  @Prop({ default: null, trim: true, type: String })
  reason!: string | null;

  @Prop({ required: true, type: String })
  fromStatus!: string;

  @Prop({ index: true, required: true, type: String })
  toStatus!: string;

  /** Phiên bản hồ sơ (reviewRevision) sau thao tác, dùng đối chiếu khi hoàn tác. */
  @Prop({ default: null, type: Number })
  applicationVersion!: number | null;

  /**
   * Snapshot trạng thái hồ sơ trước/sau thao tác và tác động phụ thuộc:
   * result, decisionReason, totalScore, scoreBreakdown, decisionEffect,
   * enrollmentId, enrollmentStatus, classId, progressionId...
   */
  @Prop({ default: {}, type: Object })
  snapshot!: Record<string, unknown>;

  /** Thao tác gốc mà bản ghi UNDO này hoàn tác. */
  @Prop({ default: null, index: true, type: String })
  revertsTransitionId!: string | null;

  /** Bản ghi UNDO đã hoàn tác thao tác này (null khi còn hiệu lực). */
  @Prop({ default: null, type: String })
  revertedByTransitionId!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ApplicationStatusTransitionDocument =
  HydratedDocument<ApplicationStatusTransitionEntity>;
export const ApplicationStatusTransitionSchema = SchemaFactory.createForClass(
  ApplicationStatusTransitionEntity,
);
ApplicationStatusTransitionSchema.index({ applicationId: 1, createdAt: 1 });
