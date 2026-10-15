import type { ClientSession, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { AuditLogDocument } from '../../database/schemas/audit-log.schema';

/** Ghi audit PROGRAM_CYCLE, tách từ program-cycles.service.ts (không đổi logic). */
export class CycleAudit {
  constructor(private readonly auditModel: Model<AuditLogDocument>) {}

  async createAudit(
    user: AuthUser,
    action: string,
    entityId: string,
    beforeState: unknown,
    afterState: unknown,
    reason: string | null,
    session: ClientSession,
  ) {
    await this.auditModel.create(
      [
        {
          action,
          actorRole: user.roleCodes[0],
          actorUserId: user.id,
          afterState,
          beforeState,
          entityId,
          entityType: 'PROGRAM_CYCLE',
          reason,
        },
      ],
      { session },
    );
  }
}
