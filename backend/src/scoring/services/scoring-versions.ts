import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { findCriterionType } from '../criterion-catalog';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type {
  EmbeddedEvaluationCriterion,
  ScoringRuleSetVersionDocument,
} from '../schemas/scoring-set-version.schema';
import type {
  EvaluationCriterionResponse,
  RuleSetVersionResponse,
  VersionUsageDetailsResponse,
} from '../scoring.types';
import type { ScoringValidatorService } from '../scoring-validator.service';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringAudit } from './scoring-audit';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import { mapCriterion, mapRule, mapVersion } from './scoring-mappers';
import type { ScoringValidationRules } from './scoring-validation-rules';
import type { VersionRemoval } from './scoring-version-removal';
import type { VersionUsage } from './scoring-version-usage';

/** Vòng đời phiên bản bộ tiêu chí, tách từ scoring.service.ts (không đổi logic). */
export class ScoringVersions {
  constructor(
    private readonly connection: Connection,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly audit: ScoringAudit,
    private readonly usage: VersionUsage,
    private readonly snapshot: CriterionSnapshot,
    private readonly validator: ScoringValidatorService,
    private readonly validation: ScoringValidationRules,
    private readonly removal: VersionRemoval,
  ) {}

  private async resolveVisibleRuleSetAccess(
    user: AuthUser,
    ruleSetId: string,
  ): Promise<{ canManage: boolean; canCollaborate: boolean }> {
    const ruleSet = await this.accessScope.requireVisibleRuleSet(user, ruleSetId);
    const userOrgScope = await this.accessScope.getUserOrganizationScope(user);
    const canManage = await this.accessScope.isRuleSetManageableByUser(user, ruleSet, userOrgScope);
    const canCollaborate = this.accessScope.canCollaborateRuleSet(user, ruleSet, userOrgScope);
    return { canManage, canCollaborate };
  }

  async listVersions(user: AuthUser, ruleSetId: string): Promise<RuleSetVersionResponse[]> {
    const { canManage, canCollaborate } = await this.resolveVisibleRuleSetAccess(user, ruleSetId);
    const versions = await this.versionModel
      .find({
        scoringRuleSetId: ruleSetId,
        ...(!canManage && !canCollaborate ? { status: 'PUBLISHED' } : {}),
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
        const ruleSetDoc = await this.ruleSetModel
          .findById(ruleSetId)
          .select({ applicationFormTemplate: 1 })
          .session(session)
          .lean()
          .exec();
        const sourceFormTemplate = (source.applicationFormTemplate ??
          ruleSetDoc?.applicationFormTemplate ??
          null) as Record<string, unknown> | null;
        if (!source.applicationFormTemplate && ruleSetDoc?.applicationFormTemplate) {
          await this.versionModel.updateOne(
            { _id: source._id, applicationFormTemplate: null },
            {
              $set: {
                applicationFormTemplate: structuredClone(ruleSetDoc.applicationFormTemplate),
              },
            },
            { session },
          );
        }
        const latestVersionNumber = versions[0]?.versionNumber ?? source.versionNumber;
        const nextVersionNumber = (Math.round(latestVersionNumber * 10) + 1) / 10;
        const clonedCriteria: EmbeddedEvaluationCriterion[] = [];
        for (const criterion of source.criteria ?? []) {
          clonedCriteria.push(await this.snapshot.buildCriterionSnapshot(criterion, session));
        }
        await this.versionModel.create(
          [
            {
              _id: newVersionId,
              scoringRuleSetId: ruleSetId,
              versionNumber: nextVersionNumber,
              status: 'DRAFT',
              isActive: true,
              scoringPolicy: 'SUBMITTED_ONLY',
              criteria: clonedCriteria,
              applicationFormTemplate: sourceFormTemplate
                ? (structuredClone(sourceFormTemplate) as Record<string, unknown>)
                : null,
            },
          ],
          { session },
        );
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
        const blockingCycles = await this.evaluationCycleModel
          .find({
            scoringRuleSetVersionId: versionId,
            status: { $ne: 'ENDED' },
            deletedAt: null,
          })
          .select({ _id: 1, name: 1, status: 1, programId: 1, academicYear: 1, roundNumber: 1 })
          .session(session)
          .lean()
          .exec();
        if (blockingCycles.length > 0) {
          const programIds = [
            ...new Set(blockingCycles.map((cycle) => cycle.programId).filter(Boolean)),
          ];
          const programs = programIds.length
            ? await this.programModel
                .find({ _id: { $in: programIds } })
                .select({ _id: 1, name: 1, code: 1 })
                .session(session)
                .lean()
                .exec()
            : [];
          const programById = new Map(programs.map((program) => [String(program._id), program]));
          const sortedCycles = [...blockingCycles].sort((a, b) => {
            const rank = (status: string) =>
              status === 'IN_PROGRESS' ? 0 : status === 'DRAFT' ? 1 : 2;
            const diff = rank(a.status) - rank(b.status);
            return diff !== 0 ? diff : (a.name ?? '').localeCompare(b.name ?? '', 'vi');
          });
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED',
            message: 'Phiên bản còn được dùng bởi đợt xét tuyển chưa kết thúc.',
            blockers: {
              blockingCycleCount: sortedCycles.length,
              cycles: sortedCycles.map((cycle) => {
                const program = programById.get(String(cycle.programId));
                return {
                  cycleId: cycle._id,
                  name: cycle.name || `Đợt ${cycle.roundNumber ?? 1}`,
                  status: cycle.status,
                  canReplace: cycle.status === 'DRAFT',
                  programId: cycle.programId,
                  ...(program?.name ? { programName: program.name } : {}),
                  ...(program?.code ? { programCode: program.code } : {}),
                  ...(cycle.academicYear ? { academicYear: cycle.academicYear } : {}),
                };
              }),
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
    const { canManage, canCollaborate } = await this.resolveVisibleRuleSetAccess(
      user,
      version.scoringRuleSetId,
    );
    if (!canManage && !canCollaborate && version.status !== 'PUBLISHED') {
      throw new NotFoundException('Không tìm thấy phiên bản trong phạm vi của bạn.');
    }
    return this.loadCriteria(versionId);
  }

  async loadCriteria(versionId: string): Promise<EvaluationCriterionResponse[]> {
    const version = await this.versionModel
      .findById(versionId)
      .select({ criteria: 1 })
      .lean()
      .exec();
    const criteria = [...(version?.criteria ?? [])].sort(
      (a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime(),
    );
    return criteria.map((criterion) =>
      mapCriterion(
        criterion,
        (criterion.rules ?? []).map((rule) => mapRule(rule)),
        versionId,
      ),
    );
  }

  async touchVersion(id: string, session: ClientSession): Promise<void> {
    await this.versionModel.updateOne(
      { _id: id },
      { $set: { updatedAt: new Date() } },
      { session },
    );
  }

  async archiveVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    return this.removal.archiveVersion(user, versionId);
  }

  async deleteVersion(user: AuthUser, versionId: string): Promise<null> {
    return this.removal.deleteVersion(user, versionId);
  }

  async getVersionUsageDetails(
    user: AuthUser,
    versionId: string,
  ): Promise<VersionUsageDetailsResponse> {
    const version = await this.versionModel
      .findById(versionId)
      .select({ _id: 1, scoringRuleSetId: 1, status: 1 })
      .lean()
      .exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    const { canManage, canCollaborate } = await this.resolveVisibleRuleSetAccess(
      user,
      version.scoringRuleSetId,
    );
    if (!canManage && !canCollaborate && version.status !== 'PUBLISHED') {
      throw new NotFoundException('Không tìm thấy phiên bản trong phạm vi của bạn.');
    }
    return this.usage.collectUsageDetails([versionId], {
      ruleSetId: version.scoringRuleSetId,
      versionId,
    });
  }

  async publishVersion(
    user: AuthUser,
    versionId: string,
    expectedUpdatedAt: string,
  ): Promise<RuleSetVersionResponse> {
    const version = await this.accessScope.requireDraftVersion(user, versionId);
    const ruleSet = await this.accessScope.requireOwnedRuleSet(user, version.scoringRuleSetId);
    this.accessScope.assertRuleSetIsActive(ruleSet);
    const criteria = await this.listCriteria(user, versionId);
    if (criteria.length === 0) {
      throw new ConflictException('Cần ít nhất một tiêu chí trước khi công bố.');
    }
    const activeForm = (version.applicationFormTemplate ?? ruleSet.applicationFormTemplate) as {
      blocks?: Array<{ content?: unknown }>;
    } | null;
    if (activeForm && Array.isArray(activeForm.blocks)) {
      const validCodes = new Set(criteria.map((c) => c.code.toUpperCase()));
      const orphanedSet = new Set<string>();
      const pattern = /\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
      for (const block of activeForm.blocks) {
        if (typeof block?.content !== 'string') {
          continue;
        }
        pattern.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(block.content)) !== null) {
          const code = match[1].toUpperCase();
          if (!validCodes.has(code)) {
            orphanedSet.add(code);
          }
        }
      }
      if (orphanedSet.size > 0) {
        throw new ConflictException(
          `Mẫu đơn xét tuyển còn gắn mã tiêu chí đã bị xóa (${[...orphanedSet].join(', ')}). Vui lòng cập nhật mẫu đơn trước khi công bố.`,
        );
      }
    }
    criteria.forEach((criterion) => {
      const criterionDto = {
        ...criterion,
        categoryCode: criterion.categoryCode ?? undefined,
        criterionTypeCode: criterion.criterionTypeCode ?? undefined,
        gpaConfig: criterion.gpaConfig ?? undefined,
        creditConfig: criterion.creditConfig ?? undefined,
        professionalTrainingConfig: criterion.professionalTrainingConfig ?? undefined,
        rules: criterion.rules.map((rule) => ({
          ruleType: rule.ruleType,
          metricCode: rule.metricCode,
          minValue: rule.minValue ?? undefined,
          minInclusive: rule.minInclusive ?? undefined,
          maxValue: rule.maxValue ?? undefined,
          maxInclusive: rule.maxInclusive ?? undefined,
          categoryValue: rule.categoryValue ?? undefined,
          convertedScore: rule.convertedScore,
        })),
      };
      this.validator.validateCriterion(criterionDto);
      const definition = criterion.criterionTypeCode
        ? findCriterionType(criterion.criterionTypeCode)
        : undefined;
      if (definition) {
        this.validation.validateRulesForDefinition(criterionDto, definition);
      }
    });
    const expected = new Date(expectedUpdatedAt);
    if (Number.isNaN(expected.getTime()) || version.updatedAt.getTime() !== expected.getTime()) {
      throw new ConflictException('Phiên bản đã thay đổi. Vui lòng tải lại trước khi công bố.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const result = await this.versionModel.updateOne(
          { _id: versionId, status: 'DRAFT', updatedAt: expected },
          {
            $set: { status: 'PUBLISHED', publishedAt: new Date(), scoringPolicy: 'SUBMITTED_ONLY' },
          },
          { session },
        );
        if (result.modifiedCount !== 1) {
          throw new ConflictException('Phiên bản vừa được công bố hoặc thay đổi bởi người khác.');
        }
        await this.audit.createAudit(
          user,
          'PUBLISH',
          'ScoringRuleSetVersion',
          versionId,
          {},
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    const published = await this.versionModel.findById(versionId).lean().exec();
    return mapVersion(published!);
  }
}
