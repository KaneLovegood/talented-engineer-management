import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Connection, Model } from 'mongoose';

import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import { RuleSetLifecycle, type ScoringRuleSetResponse } from '../scoring.types';
import { backfillEndedCyclesSnapshotForVersions } from './cycle-snapshot.util';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringAudit } from './scoring-audit';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import type { RuleSetsRead } from './scoring-rule-sets-read';
import type { VersionUsage } from './scoring-version-usage';

/** Dừng / bật / xóa rule-set, tách từ scoring.service.ts (không đổi logic). */
export class RuleSetsLifecycle {
  constructor(
    private readonly connection: Connection,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly audit: ScoringAudit,
    private readonly read: RuleSetsRead,
    private readonly usage: VersionUsage,
    private readonly snapshot?: CriterionSnapshot,
  ) {}

  async deactivateRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    this.access.assertCanDeactivateRuleSet(user);
    const ruleSet = await this.accessScope.requireOwnedRuleSet(user, ruleSetId);
    if (ruleSet.isActive === false) {
      throw new ConflictException('Bộ tiêu chí đã ngừng hoạt động.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const versions = await this.versionModel
          .find({ scoringRuleSetId: ruleSetId })
          .select({ _id: 1 })
          .session(session)
          .lean()
          .exec();
        const blockingCycleCount = versions.length
          ? await this.evaluationCycleModel
              .countDocuments({
                scoringRuleSetVersionId: { $in: versions.map((version) => version._id) },
                status: { $ne: 'ENDED' },
              })
              .session(session)
          : 0;
        if (blockingCycleCount) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_DEACTIVATE_BLOCKED',
            message: 'Bộ tiêu chí còn được dùng bởi đợt xét tuyển chưa kết thúc.',
            blockers: { activeCycleCount: blockingCycleCount },
          });
        }
        await this.ruleSetModel.updateOne(
          { _id: ruleSetId, isActive: { $ne: false } },
          { $set: { isActive: false } },
          { session },
        );
        await this.versionModel.updateMany(
          { scoringRuleSetId: ruleSetId, isActive: { $ne: false } },
          { $set: { isActive: false } },
          { session },
        );
        await this.audit.createAudit(
          user,
          'DEACTIVATE',
          'ScoringRuleSet',
          ruleSetId,
          { previousIsActive: true },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    const deactivated = (
      ruleSet.isSystemTemplate
        ? await this.read.listSystemTemplatesForManagement(user)
        : (await this.read.listRuleSets(user)).items
    ).find((item) => item.id === ruleSetId);
    if (!deactivated) {
      throw new ConflictException('Không thể tải lại bộ tiêu chí vừa dừng.');
    }
    return deactivated;
  }

  async activateRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    this.access.assertCanDeactivateRuleSet(user);
    const ruleSet = await this.accessScope.requireOwnedRuleSet(user, ruleSetId);
    if (ruleSet.isActive !== false) {
      throw new ConflictException('Bộ tiêu chí đang hoạt động.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.updateOne(
          { _id: ruleSetId, isActive: false },
          { $set: { isActive: true } },
          { session },
        );
        await this.versionModel.updateMany(
          { scoringRuleSetId: ruleSetId, status: 'PUBLISHED' },
          { $set: { isActive: true } },
          { session },
        );
        await this.audit.createAudit(
          user,
          'ACTIVATE',
          'ScoringRuleSet',
          ruleSetId,
          { previousIsActive: false },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    const activated = (
      ruleSet.isSystemTemplate
        ? await this.read.listSystemTemplatesForManagement(user)
        : (await this.read.listRuleSets(user)).items
    ).find((item) => item.id === ruleSetId);
    if (!activated) {
      throw new ConflictException('Không thể tải lại bộ tiêu chí vừa kích hoạt.');
    }
    return activated;
  }

  async deleteRuleSet(user: AuthUser, ruleSetId: string): Promise<null> {
    this.access.assertCriteriaManager(user);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const ruleSet = await this.ruleSetModel.findById(ruleSetId).session(session).exec();
        if (!ruleSet || !(await this.accessScope.isRuleSetManageableByUser(user, ruleSet))) {
          throw new NotFoundException('Không tìm thấy bộ quy tắc.');
        }

        const versions = await this.versionModel
          .find({ scoringRuleSetId: ruleSet._id })
          .select({ _id: 1, 'criteria._id': 1 })
          .session(session)
          .lean()
          .exec();
        const targetVersionIds = versions.map((v) => v._id);
        const targetCriterionIds = versions.flatMap((v) => (v.criteria ?? []).map((c) => c._id));

        const details = await this.usage.collectUsageDetails(targetVersionIds, {
          ruleSetId: ruleSet._id,
          session,
        });

        if (details.usage.isInUse) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_DELETE_BLOCKED',
            message:
              'Bộ tiêu chí không thể xóa vĩnh viễn do đã được gắn cho chương trình, đợt xét tuyển hoặc có dữ liệu liên kết.',
            references: details.references,
            externalReferences: details.externalReferences,
            unlinkedApplicationCount: details.unlinkedApplicationCount,
            blockers: {
              programCycleCount: details.usage.evaluationCycleCount,
              evaluationCycleCount: details.usage.evaluationCycleCount,
              applicationCount: details.usage.applicationCount,
              externalRuleSourceReferenceCount: details.usage.externalRuleSourceReferenceCount,
            },
          });
        }

        await backfillEndedCyclesSnapshotForVersions(
          targetVersionIds,
          {
            cycleModel: this.evaluationCycleModel,
            ruleSetModel: this.ruleSetModel,
            ruleSetVersionModel: this.versionModel,
          },
          session,
        );
        if (
          targetCriterionIds.length > 0 &&
          this.snapshot &&
          typeof this.versionModel.updateMany === 'function'
        ) {
          await this.snapshot.deleteCriteriaWithOwnershipTransfer(targetCriterionIds, session);
        }
        await this.versionModel.deleteMany({ scoringRuleSetId: ruleSet._id }, { session });
        await this.ruleSetModel.deleteOne({ _id: ruleSet._id }, { session });
        await this.audit.createAudit(
          user,
          'DELETE',
          'ScoringRuleSet',
          ruleSet._id,
          {
            deletedVersionCount: targetVersionIds.length,
            deletedCriterionCount: targetCriterionIds.length,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return null;
  }

  async archiveRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    this.access.assertCriteriaManager(user);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
        const ruleSet = isSystemAdmin
          ? await this.ruleSetModel
              .findOne({ _id: ruleSetId, deletedAt: null })
              .session(session)
              .exec()
          : await this.ruleSetModel
              .findOne({
                _id: ruleSetId,
                deletedAt: null,
                $or: [{ ownerMajorHeadId: user.id }, { allowedCoordinatorIds: user.id }],
              })
              .session(session)
              .exec();

        if (!ruleSet) {
          throw new NotFoundException('Không tìm thấy bộ quy tắc.');
        }

        await this.ruleSetModel.updateOne(
          { _id: ruleSetId, deletedAt: null },
          { $set: { deletedAt: new Date(), isActive: false } },
          { session },
        );
        await this.audit.createAudit(
          user,
          'ARCHIVE',
          'ScoringRuleSet',
          ruleSetId,
          {
            previousIsActive: ruleSet.isActive !== false,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    const archived = (
      await this.read.listRuleSets(user, { lifecycle: RuleSetLifecycle.ARCHIVED })
    ).items.find((item) => item.id === ruleSetId);
    if (!archived) {
      throw new ConflictException('Không thể tải lại bộ tiêu chí vừa lưu trữ.');
    }
    return archived;
  }
}
