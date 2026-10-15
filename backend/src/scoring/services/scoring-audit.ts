import type { ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import type { AuditLogDocument } from '../../database/schemas/audit-log.schema';

/** Ghi audit Scoring, tách từ scoring.service.ts (không đổi logic). */
export class ScoringAudit {
  constructor(private readonly auditModel: Model<AuditLogDocument>) {}

  async createAudit(
    actor: AuthUser,
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    await this.auditModel.create(
      [
        {
          _id: uuidv7(),
          actorUserId: actor.id,
          actorRole: actor.roleCodes[0],
          action,
          entityType,
          entityId,
          metadata: details,
        },
      ],
      { session },
    );
  }
}
