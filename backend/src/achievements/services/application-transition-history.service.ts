import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { type AuditLogDocument, AuditLogEntity } from '../../database/schemas/audit-log.schema';
import {
  type ApplicationStatusTransitionDocument,
  ApplicationStatusTransitionEntity,
  type ApplicationStatusTransitionStatus,
} from '../schemas/application-status-transition.schema';

/**
 * Lịch sử chuyển trạng thái hồ sơ: snapshot state, ghi transition, tra cứu
 * thao tác hoàn tác được. Dùng chung cho luồng duyệt/chốt/hoàn tác và màn
 * hình chi tiết (hiển thị undo).
 */
@Injectable()
export class ApplicationTransitionHistoryService {
  constructor(
    @InjectModel(ApplicationStatusTransitionEntity.name)
    private readonly applicationTransitionModel: Model<ApplicationStatusTransitionDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
  ) {}

  snapshotApplicationState(app: {
    decisionEffect?: unknown;
    decisionReason?: string | null;
    enrollmentId?: string | null;
    scoreBreakdown?: unknown;
    status: string;
    outcomeStatus?: string | null;
    totalScore?: unknown;
  }): Record<string, unknown> {
    return {
      decisionEffect: app.decisionEffect ?? null,
      decisionReason: app.decisionReason ?? null,
      enrollmentId: app.enrollmentId ?? null,
      scoreBreakdown: app.scoreBreakdown ?? [],
      status: app.status,
      outcomeStatus: app.outcomeStatus ?? null,
      totalScore: app.totalScore?.toString?.() ?? String(app.totalScore ?? '0'),
    };
  }

  async recordApplicationTransition(
    input: {
      action: 'BASELINE' | 'DECISION' | 'CONFIRM_OUTCOME' | 'UNASSIGN_CLASS' | 'UNDO';
      actorUserId?: string | null;
      applicationId: string;
      applicationVersion?: number | null;
      fromStatus: ApplicationStatusTransitionStatus;
      reason?: string | null;
      revertsTransitionId?: string | null;
      snapshot?: Record<string, unknown>;
      toStatus: ApplicationStatusTransitionStatus;
    },
    session?: ClientSession,
  ) {
    const [created] = await this.applicationTransitionModel.create(
      [
        {
          _id: uuidv7(),
          action: input.action,
          actorUserId: input.actorUserId ?? null,
          applicationId: input.applicationId,
          applicationVersion: input.applicationVersion ?? null,
          fromStatus: input.fromStatus,
          reason: input.reason ?? null,
          revertedByTransitionId: null,
          revertsTransitionId: input.revertsTransitionId ?? null,
          snapshot: input.snapshot ?? {},
          toStatus: input.toStatus,
        },
      ],
      { session },
    );
    return created;
  }

  /**
   * Thao tác mới nhất còn hiệu lực của hồ sơ (bỏ qua BASELINE và các bản ghi
   * UNDO). Sau mỗi lần hoàn tác, thao tác trước đó tự trở thành đối tượng
   * hoàn tác tiếp theo nếu trạng thái và dữ liệu phụ thuộc vẫn khớp.
   */
  async getUndoableTransition(
    applicationId: string,
    session?: ClientSession,
  ): Promise<ApplicationStatusTransitionDocument | null> {
    const query = this.applicationTransitionModel
      .findOne({
        action: { $in: ['DECISION', 'CONFIRM_OUTCOME', 'UNASSIGN_CLASS'] },
        applicationId,
        revertedByTransitionId: null,
      })
      .sort({ createdAt: -1, _id: -1 });
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  async createSystemAdminReviewAudit(
    user: AuthUser,
    input: {
      action: string;
      afterState: Record<string, unknown>;
      beforeState: Record<string, unknown>;
      entityId: string;
      entityType: string;
      metadata?: Record<string, unknown>;
    },
    session?: ClientSession,
  ): Promise<void> {
    if (!user.roleCodes?.includes('SYSTEM_ADMINISTRATOR')) {
      return;
    }
    const audit = {
      _id: uuidv7(),
      ...input,
      actorRole: 'SYSTEM_ADMINISTRATOR',
      actorUserId: user.id,
      reason: null,
    };
    if (session) {
      await this.auditModel.create([audit], { session });
      return;
    }
    await this.auditModel.create(audit);
  }

  presentUndoableTransition(
    transition: ApplicationStatusTransitionDocument | null,
  ): Record<string, unknown> | null {
    if (!transition) {
      return null;
    }
    return {
      action: transition.action,
      actedAt:
        transition.createdAt instanceof Date
          ? transition.createdAt.toISOString()
          : String(transition.createdAt ?? ''),
      actorUserId: transition.actorUserId,
      fromStatus: transition.fromStatus,
      id: transition._id,
      reason: transition.reason,
      toStatus: transition.toStatus,
    };
  }
}
