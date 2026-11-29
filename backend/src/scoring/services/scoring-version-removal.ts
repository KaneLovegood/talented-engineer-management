import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Connection, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type { RuleSetVersionResponse } from '../scoring.types';
import { backfillEndedCyclesSnapshotForVersions } from './cycle-snapshot.util';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringAudit } from './scoring-audit';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import { mapVersion } from './scoring-mappers';
import type { VersionUsage } from './scoring-version-usage';

/** Lưu trữ / xóa vĩnh viễn phiên bản, tách từ scoring.service.ts (không đổi logic). */
export class VersionRemoval {
  constructor(
    private readonly connection: Connection,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly audit: ScoringAudit,
    private readonly usage: VersionUsage,
    private readonly snapshot?: CriterionSnapshot,
  ) {}

  async archiveVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    this.access.assertVersionArchiveManager(user);
    await this.accessScope.requireVersionLifecycleScope(user, versionId);

    const session = await this.connection.startSession();
    let archivedVersion: ScoringRuleSetVersionDocument | null = null;
    try {
      await session.withTransaction(async () => {
        const currentVersion = await this.versionModel.findById(versionId).session(session).exec();
        if (!currentVersion) {
          throw new NotFoundException('Không tìm thấy phiên bản.');
        }
        if (currentVersion.status !== 'DRAFT' || currentVersion.publishedAt !== null) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED',
            message: 'Chỉ có thể lưu trữ phiên bản nháp chưa từng được công bố.',
          });
        }

        const evaluationCycleCount = await this.evaluationCycleModel
          .countDocuments({ scoringRuleSetVersionId: versionId })
          .session(session);
        const applicationCount = await this.applicationModel
          .countDocuments({ scoringRuleSetVersionId: versionId })
          .session(session);
        if (evaluationCycleCount > 0 || applicationCount > 0) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED',
            message: 'Phiên bản đã có dữ liệu liên kết nên không thể lưu trữ.',
            blockers: {
              programCycleCount: evaluationCycleCount,
              evaluationCycleCount,
              applicationCount,
            },
          });
        }

        archivedVersion = await this.versionModel
          .findOneAndUpdate(
            { _id: versionId, publishedAt: null, status: 'DRAFT' },
            { $set: { archivedAt: new Date(), status: 'ARCHIVED' } },
            { returnDocument: 'after', session },
          )
          .exec();
        if (!archivedVersion) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_VERSION_CONFLICT',
            message: 'Trạng thái phiên bản đã thay đổi trong lúc lưu trữ.',
          });
        }
        await this.audit.createAudit(
          user,
          'ARCHIVE',
          'ScoringRuleSetVersion',
          versionId,
          { previousStatus: currentVersion.status },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return mapVersion(archivedVersion!);
  }

  async deleteVersion(user: AuthUser, versionId: string): Promise<null> {
    await this.accessScope.requireVersionLifecycleScope(user, versionId);

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const currentVersion = await this.versionModel.findById(versionId).session(session).exec();
        if (!currentVersion) {
          throw new NotFoundException('Không tìm thấy phiên bản.');
        }
        const details = await this.usage.collectUsageDetails([versionId], {
          ruleSetId: currentVersion.scoringRuleSetId,
          versionId,
          session,
        });
        if (details.usage.isInUse) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
            message: 'Phiên bản không thể xóa vĩnh viễn do đã có dữ liệu liên kết.',
            references: details.references,
            externalReferences: details.externalReferences,
            unlinkedApplicationCount: details.unlinkedApplicationCount,
            blockers: {
              evaluationCycleCount: details.usage.evaluationCycleCount,
              programCycleCount: details.usage.evaluationCycleCount,
              applicationCount: details.usage.applicationCount,
              externalRuleSourceReferenceCount: details.usage.externalRuleSourceReferenceCount,
            },
          });
        }

        const embeddedCriteria = currentVersion.criteria ?? [];
        const deletedCriterionCount = embeddedCriteria.length;
        const deletedRuleCount = embeddedCriteria.reduce(
          (sum, criterion) => sum + (criterion.rules?.length ?? 0),
          0,
        );
        await backfillEndedCyclesSnapshotForVersions(
          [versionId],
          {
            cycleModel: this.evaluationCycleModel,
            ruleSetModel: this.ruleSetModel,
            ruleSetVersionModel: this.versionModel,
          },
          session,
        );
        if (
          embeddedCriteria.length > 0 &&
          this.snapshot &&
          typeof this.versionModel.updateMany === 'function'
        ) {
          await this.snapshot.deleteCriteriaWithOwnershipTransfer(
            embeddedCriteria.map((item) => item._id),
            session,
          );
        }
        const deletedVersion = await this.versionModel.deleteOne(
          {
            _id: versionId,
            publishedAt: currentVersion.publishedAt,
            status: currentVersion.status,
          },
          { session },
        );
        if (deletedVersion.deletedCount !== 1) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_VERSION_CONFLICT',
            message: 'Trạng thái phiên bản đã thay đổi trong lúc xóa.',
          });
        }
        await this.audit.createAudit(
          user,
          'DELETE',
          'ScoringRuleSetVersion',
          versionId,
          {
            deletedCriterionCount,
            deletedRuleCount,
            previousStatus: currentVersion.status,
          },
          session,
        );

        const hasRemainingVersion = await this.versionModel
          .exists({
            _id: { $ne: versionId },
            scoringRuleSetId: currentVersion.scoringRuleSetId,
          })
          .session(session);

        if (!hasRemainingVersion) {
          await this.ruleSetModel.deleteOne({ _id: currentVersion.scoringRuleSetId }, { session });
          await this.audit.createAudit(
            user,
            'DELETE',
            'ScoringRuleSet',
            currentVersion.scoringRuleSetId,
            { reason: 'Deleted last version of scoring rule set' },
            session,
          );
        }
      });
    } finally {
      await session.endSession();
    }
    return null;
  }
}
