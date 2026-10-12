import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { EvaluationCriterionDocument } from '../schemas/scoring-criteria.schema';
import type { ScoringRuleDocument } from '../schemas/scoring-rule.schema';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type { EvaluationCriterionResponse, RuleSetVersionResponse } from '../scoring.types';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringAudit } from './scoring-audit';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import { mapCriterion, mapVersion } from './scoring-mappers';
import type { VersionUsage } from './scoring-version-usage';

/** Vòng đời phiên bản bộ tiêu chí, tách từ scoring.service.ts (không đổi logic). */
export class ScoringVersions {
  constructor(
    private readonly connection: Connection,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly ruleModel: Model<ScoringRuleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly audit: ScoringAudit,
    private readonly usage: VersionUsage,
    private readonly snapshot: CriterionSnapshot,
  ) {}

  async listVersions(user: AuthUser, ruleSetId: string): Promise<RuleSetVersionResponse[]> {
    const ruleSet = await this.accessScope.requireVisibleRuleSet(user, ruleSetId);
    const canManage = await this.accessScope.isRuleSetManageableByUser(user, ruleSet);
    const versions = await this.versionModel
      .find({
        scoringRuleSetId: ruleSetId,
        ...(!canManage ? { status: 'PUBLISHED' } : {}),
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    const usageByVersion = await this.usage.collectVersionUsage(
      versions.map((version) => version._id),
    );
    return versions.map((version) => mapVersion(version, usageByVersion.get(version._id)));
  }

  async cloneVersion(
    user: AuthUser,
    ruleSetId: string,
    sourceVersionId?: string,
  ): Promise<RuleSetVersionResponse> {
    await this.accessScope.requireOwnedRuleSet(user, ruleSetId);
    const session = await this.connection.startSession();
    let newVersionId = '';
    try {
      await session.withTransaction(async () => {
        const versions = await this.versionModel
          .find({ scoringRuleSetId: ruleSetId })
          .sort({ versionNumber: -1 })
          .session(session)
          .lean()
          .exec();
        const source = sourceVersionId
          ? versions.find((version) => version._id === sourceVersionId)
          : versions.find((version) => version.status !== 'ARCHIVED');
        if (!source) {
          throw new NotFoundException('Bộ quy tắc chưa có phiên bản.');
        }
        if (source.status === 'ARCHIVED') {
          throw new ConflictException('Phiên bản đã lưu trữ không thể dùng để tạo phiên bản mới.');
        }

        newVersionId = uuidv7();
        const latestVersionNumber = versions[0]?.versionNumber ?? source.versionNumber;
        const nextVersionNumber = (Math.round(latestVersionNumber * 10) + 1) / 10;
        await this.versionModel.create(
          [
            {
              _id: newVersionId,
              scoringRuleSetId: ruleSetId,
              versionNumber: nextVersionNumber,
              status: 'DRAFT',
              isActive: true,
              scoringPolicy: 'SUBMITTED_ONLY',
            },
          ],
          { session },
        );
        const criteria = await this.criterionModel
          .find({ scoringRuleSetVersionId: source._id })
          .session(session)
          .lean()
          .exec();
        for (const criterion of criteria) {
          await this.snapshot.createCriterionSnapshot(criterion, newVersionId, session);
        }
        await this.audit.createAudit(
          user,
          'CLONE',
          'ScoringRuleSetVersion',
          newVersionId,
          { sourceVersionId: source._id },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    const version = await this.versionModel.findById(newVersionId).lean().exec();
    if (!version) {
      throw new ConflictException('Không thể tạo phiên bản mới.');
    }
    return mapVersion(version);
  }

  async deactivateVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    const version = await this.accessScope.requireVersionLifecycleScope(user, versionId);
    if (version.status !== 'PUBLISHED') {
      throw new ConflictException('Chỉ có thể dừng phiên bản đã công bố.');
    }
    if (version.isActive === false) {
      throw new ConflictException('Phiên bản đã dừng hoạt động.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const visiblePrograms = await this.programModel
          .find(
            user.roleCodes.includes('MAJOR_HEAD')
              ? { majorCode: { $in: user.majorCodes } }
              : { _id: { $in: user.programIds } },
          )
          .select({ _id: 1 })
          .session(session)
          .lean()
          .exec();
        const blockingCycleCount = await this.evaluationCycleModel
          .countDocuments({
            scoringRuleSetVersionId: versionId,
            status: { $ne: 'ENDED' },
          })
          .session(session);
        const visibleBlockingCycles = blockingCycleCount
          ? await this.evaluationCycleModel
              .find({
                programId: { $in: visiblePrograms.map((program) => program._id) },
                scoringRuleSetVersionId: versionId,
                status: { $ne: 'ENDED' },
              })
              .select({ _id: 1, name: 1, status: 1 })
              .session(session)
              .lean()
              .exec()
          : [];
        if (blockingCycleCount) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED',
            message: 'Phiên bản còn được dùng bởi đợt xét tuyển chưa kết thúc.',
            blockers: {
              blockingCycleCount,
              cycles: visibleBlockingCycles.map((cycle) => ({
                cycleId: cycle._id,
                name: cycle.name,
                status: cycle.status,
                canReplace: cycle.status === 'DRAFT',
              })),
            },
          });
        }
        const result = await this.versionModel.updateOne(
          { _id: versionId, isActive: { $ne: false } },
          { $set: { isActive: false } },
          { session },
        );
        if (result.matchedCount !== 1) {
          throw new ConflictException(
            'Trạng thái phiên bản đã thay đổi. Vui lòng tải lại dữ liệu.',
          );
        }
        await this.audit.createAudit(
          user,
          'DEACTIVATE',
          'ScoringRuleSetVersion',
          versionId,
          { previousIsActive: true },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return mapVersion({ ...version.toObject(), isActive: false });
  }

  async activateVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    const version = await this.accessScope.requireVersionLifecycleScope(user, versionId);
    if (version.status !== 'PUBLISHED') {
      throw new ConflictException('Chỉ có thể kích hoạt phiên bản đã công bố.');
    }
    if (version.isActive !== false) {
      throw new ConflictException('Phiên bản đang hoạt động.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const result = await this.versionModel.updateOne(
          { _id: versionId, isActive: false },
          { $set: { isActive: true } },
          { session },
        );
        if (result.matchedCount !== 1) {
          throw new ConflictException(
            'Trạng thái phiên bản đã thay đổi. Vui lòng tải lại dữ liệu.',
          );
        }
        await this.ruleSetModel.updateOne(
          { _id: version.scoringRuleSetId, isActive: false },
          { $set: { isActive: true } },
          { session },
        );
        await this.audit.createAudit(
          user,
          'ACTIVATE',
          'ScoringRuleSetVersion',
          versionId,
          { previousIsActive: false },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return mapVersion({ ...version.toObject(), isActive: true });
  }

  async listCriteria(user: AuthUser, versionId: string): Promise<EvaluationCriterionResponse[]> {
    const version = await this.versionModel.findById(versionId).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    const ruleSet = await this.accessScope.requireVisibleRuleSet(user, version.scoringRuleSetId);
    const canManage = await this.accessScope.isRuleSetManageableByUser(user, ruleSet);
    if (!canManage && version.status !== 'PUBLISHED') {
      throw new NotFoundException('Không tìm thấy phiên bản trong phạm vi của bạn.');
    }
    return this.loadCriteria(versionId);
  }

  async loadCriteria(versionId: string): Promise<EvaluationCriterionResponse[]> {
    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: versionId })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return criteria.map((criterion) => mapCriterion(criterion, []));
  }

  async touchVersion(id: string, session: ClientSession): Promise<void> {
    await this.versionModel.updateOne(
      { _id: id },
      { $set: { updatedAt: new Date() } },
      { session },
    );
  }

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
        const cycles = await this.evaluationCycleModel
          .find({
            $or: [
              { scoringRuleSetVersionId: versionId },
              { 'scoringRuleSetVersionHistory.versionId': versionId },
            ],
          })
          .select({ _id: 1, name: 1, programId: 1, roundNumber: 1, status: 1 })
          .session(session)
          .lean()
          .exec();

        if (cycles.length > 0) {
          const programIds = [...new Set(cycles.map((c) => c.programId).filter(Boolean))];
          const programs = programIds.length
            ? await this.programModel
                .find({ _id: { $in: programIds } })
                .select({ _id: 1, name: 1 })
                .session(session)
                .lean()
                .exec()
            : [];
          const programNameById = new Map(programs.map((p) => [p._id, p.name]));
          const references = cycles.map((c) => ({
            cycleId: c._id,
            cycleName: c.name || `Đợt ${c.roundNumber ?? 1}`,
            cycleStatus: c.status,
            programId: c.programId,
            programName: programNameById.get(c.programId) ?? c.programId,
          }));
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
            message: 'Phiên bản không thể xóa vĩnh viễn do đã có dữ liệu liên kết.',
            references,
            blockers: {
              evaluationCycleCount: cycles.length,
              programCycleCount: cycles.length,
            },
          });
        }

        const usage = await this.usage.getVersionUsage(versionId, session);
        if (usage.applicationCount > 0 || usage.externalRuleSourceReferenceCount > 0) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
            message: 'Phiên bản không thể xóa vĩnh viễn do đã có dữ liệu liên kết.',
            blockers: {
              applicationCount: usage.applicationCount,
              externalRuleSourceReferenceCount: usage.externalRuleSourceReferenceCount,
            },
          });
        }

        const criteria = await this.criterionModel
          .find({ scoringRuleSetVersionId: versionId })
          .session(session)
          .lean()
          .exec();
        const criterionIds = criteria.map((criterion) => criterion._id);

        let deletedRuleCount = 0;
        if (criterionIds.length) {
          const deletedRules = await this.ruleModel.deleteMany(
            { evaluationCriterionId: { $in: criterionIds } },
            { session },
          );
          deletedRuleCount = deletedRules.deletedCount;
          const deletedCriteria = await this.criterionModel.deleteMany(
            { scoringRuleSetVersionId: versionId },
            { session },
          );
          if (deletedCriteria.deletedCount !== criterionIds.length) {
            throw new ConflictException({
              statusCode: 409,
              code: 'SCORING_VERSION_CONFLICT',
              message: 'Dữ liệu phiên bản đã thay đổi trong lúc xóa.',
            });
          }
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
            deletedCriterionCount: criterionIds.length,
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
