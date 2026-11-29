import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { type Connection, type Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { CreateRuleSetDto } from '../dto/create-rule-set.dto';
import type { UpdateRuleSetDto } from '../dto/update-rule-set.dto';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import {
  type EmbeddedEvaluationCriterion,
  getVersionCriteria,
  type ScoringRuleSetVersionDocument,
} from '../schemas/scoring-set-version.schema';
import type { RuleSetFormTemplateResponse, ScoringRuleSetResponse } from '../scoring.types';
import { backfillEndedCyclesSnapshotForVersions } from './cycle-snapshot.util';
import { DEFAULT_ROLE_LABELS, type ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringAudit } from './scoring-audit';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import type { ScoringReusableScope } from './scoring-reusable-scope';
import type { RuleSetBundleCopy } from './scoring-rule-set-bundle-copy';
import type { RuleSetsRead } from './scoring-rule-sets-read';

/** Tạo / sửa rule-set, tách từ scoring.service.ts (không đổi logic). */
export class RuleSetsWrite {
  private readonly criteriaProfileModel = null as unknown as Model<{
    items: Array<{
      code: string;
      condition: string;
      evidence: string;
      name: string;
      pointsDescription: string;
    }>;
  }>;

  constructor(
    private readonly connection: Connection,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly reusableScope: ScoringReusableScope,
    private readonly snapshot: CriterionSnapshot,
    private readonly bundleCopy: RuleSetBundleCopy,
    private readonly audit: ScoringAudit,
    private readonly read: RuleSetsRead,
    private readonly requireOwnedRuleSet: (
      user: AuthUser,
      id: string,
    ) => Promise<ScoringRuleSetDocument>,
    private readonly evaluationCycleModel?: Model<EvaluationCycleDocument>,
  ) {}

  async createRuleSet(user: AuthUser, dto: CreateRuleSetDto): Promise<ScoringRuleSetResponse> {
    this.access.assertCriteriaManager(user);
    if (dto.systemCriteriaProfileId) {
      throw new BadRequestException(
        'System criteria profiles have been removed. Reuse criteria from a scoring rule set instead.',
      );
    }
    const publication = await this.reusableScope.resolvePublicationMetadata(user, dto);
    const reuseCriterionIds = dto.reuseCriterionIds ?? [];
    const systemCriterionCodes = dto.systemCriterionCodes ?? [];
    const sourceCount =
      Number(reuseCriterionIds.length > 0) +
      Number(Boolean(dto.sourceRuleSetId)) +
      Number(Boolean(dto.libraryTemplateId));
    if (sourceCount > 1) {
      throw new BadRequestException('Chỉ được chọn một nguồn sao chép khi tạo bộ tiêu chí.');
    }
    const sourceVersions = reuseCriterionIds.length
      ? await this.versionModel
          .find({ 'criteria._id': { $in: reuseCriterionIds } })
          .select({ _id: 1, criteria: 1 })
          .lean()
          .exec()
      : [];
    const requestedIdSet = new Set(reuseCriterionIds);
    const sourceCriteriaById = new Map(
      sourceVersions
        .flatMap((version) => getVersionCriteria(version))
        .filter((criterion) => requestedIdSet.has(criterion._id))
        .map((criterion) => [criterion._id, criterion]),
    );
    const sourceCriteria = reuseCriterionIds
      .map((id) => sourceCriteriaById.get(id))
      .filter((criterion): criterion is NonNullable<typeof criterion> => Boolean(criterion));
    if (sourceCriteria.length !== reuseCriterionIds.length) {
      throw new NotFoundException('Một hoặc nhiều tiêu chí dùng lại không còn tồn tại.');
    }
    const sourceCodes = sourceCriteria.map((criterion) => criterion.code);
    const duplicateSourceCodes = sourceCodes.filter(
      (code, index) => sourceCodes.indexOf(code) !== index,
    );
    if (duplicateSourceCodes.length) {
      throw new ConflictException(
        `Không thể dùng lại nhiều tiêu chí cùng mã: ${[...new Set(duplicateSourceCodes)].join(', ')}.`,
      );
    }
    for (const criterion of sourceCriteria) {
      await this.reusableScope.requireReusableSourceVersion(
        user,
        criterion.scoringRuleSetVersionId,
      );
    }
    const systemProfile = dto.systemCriteriaProfileId
      ? await this.criteriaProfileModel
          .findOne({
            _id: dto.systemCriteriaProfileId,
            isActive: true,
            validationStatus: 'VALID',
          })
          .lean()
          .exec()
      : null;
    if (dto.systemCriteriaProfileId && !systemProfile) {
      throw new NotFoundException('Mẫu tiêu chí hệ thống không còn khả dụng.');
    }
    const systemItems = systemProfile
      ? this.snapshot.resolveSystemCriteria(systemProfile, systemCriterionCodes)
      : [];
    const authorName = dto.authorName?.trim() || user.name || '';
    const authorRole =
      dto.authorRole?.trim() ||
      (user.roleCodes?.[0] ? (DEFAULT_ROLE_LABELS[user.roleCodes[0]] ?? user.roleCodes[0]) : '');
    const ruleSetId = uuidv7();
    const versionId = uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const bundle = dto.sourceRuleSetId
          ? await this.bundleCopy.prepareFromRuleSet(user, dto.sourceRuleSetId, session)
          : dto.libraryTemplateId
            ? await this.bundleCopy.prepareFromLibraryTemplate(user, dto.libraryTemplateId, session)
            : null;
        const copiedFormTemplate = bundle?.applicationFormTemplate ?? null;

        await this.ruleSetModel.create(
          [
            {
              _id: ruleSetId,
              entryCohortCode: dto.entryCohortCode.trim(),
              ownerMajorHeadId: user.id,
              name: dto.name.trim(),
              description: dto.description?.trim() ?? '',
              authorName,
              authorRole,
              publicationScope: publication.publicationScope,
              templateKind: dto.templateKind,
              managingDepartment: publication.managingDepartment,
              majorName: publication.majorName,
              majorCode: publication.majorCode,
              allowedCoordinatorIds: dto.allowedCoordinatorIds ?? [],
              canAnyoneComment: true,
              canAnyoneEdit: false,
              applicationFormTemplate: copiedFormTemplate
                ? (structuredClone(copiedFormTemplate) as Record<string, unknown>)
                : null,
            },
          ],
          { session },
        );
        const embeddedCriteria: EmbeddedEvaluationCriterion[] = bundle ? [...bundle.criteria] : [];
        for (const sourceCriterion of sourceCriteria) {
          embeddedCriteria.push(
            await this.snapshot.buildCriterionSnapshot(sourceCriterion, session),
          );
        }
        const now = new Date();
        for (const systemItem of systemItems) {
          embeddedCriteria.push({
            _id: uuidv7(),
            code: systemItem.code,
            categoryCode: null,
            criterionTypeCode: null,
            achievementTypeId: null,
            inputSchema: [],
            scoring: { groups: [] },
            formLayout: null,
            templateCode: null,
            name: systemItem.name,
            description: this.snapshot.systemCriterionDescription(systemItem),
            maxScore: Types.Decimal128.fromString('0'),
            weight: Types.Decimal128.fromString('1'),
            isMandatory: false,
            allowMultipleEvidence: false,
            gpaConfig: null,
            creditConfig: null,
            professionalTrainingConfig: null,
            rulesContentHash: null,
            rulesSourceCriterionId: null,
            rules: [],
            createdAt: now,
            updatedAt: now,
          });
        }
        await this.versionModel.create(
          [
            {
              _id: versionId,
              scoringRuleSetId: ruleSetId,
              versionNumber: 1,
              status: 'DRAFT',
              scoringPolicy: 'SUBMITTED_ONLY',
              criteria: embeddedCriteria,
              applicationFormTemplate: copiedFormTemplate
                ? (structuredClone(copiedFormTemplate) as Record<string, unknown>)
                : null,
            },
          ],
          { session },
        );
        await this.audit.createAudit(
          user,
          'CREATE',
          'ScoringRuleSet',
          ruleSetId,
          {
            reusedCriterionIds: reuseCriterionIds,
            sourceRuleSetId: dto.sourceRuleSetId ?? null,
            libraryTemplateId: dto.libraryTemplateId ?? null,
            systemCriteriaProfileId: dto.systemCriteriaProfileId ?? null,
            systemCriterionCodes,
            publicationScope: publication.publicationScope,
            templateKind: dto.templateKind,
            managingDepartment: publication.managingDepartment ?? null,
            majorName: publication.majorName ?? null,
            majorCode: publication.majorCode ?? null,
            allowedCoordinatorIds: dto.allowedCoordinatorIds ?? [],
          },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Bộ tiêu chí cùng tên đã tồn tại trong chương trình.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.read.listRuleSets(user)).items.find((item) => item.id === ruleSetId)!;
  }

  async updateRuleSet(
    user: AuthUser,
    ruleSetId: string,
    dto: UpdateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    this.access.assertCriteriaManager(user);
    const ruleSet = await this.requireOwnedRuleSet(user, ruleSetId);

    const updateFields: Record<string, any> = {};
    if (dto.entryCohortCode !== undefined) {
      updateFields.entryCohortCode = dto.entryCohortCode.trim();
    }
    if (dto.name !== undefined) {
      updateFields.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      updateFields.description = dto.description.trim();
    }
    if (dto.authorName !== undefined) {
      updateFields.authorName = dto.authorName.trim();
    }
    if (dto.authorRole !== undefined) {
      updateFields.authorRole = dto.authorRole.trim();
    }
    if (dto.publicationScope !== undefined) {
      updateFields.publicationScope = dto.publicationScope;
    }
    if (dto.templateKind !== undefined) {
      if (ruleSet.templateKind && ruleSet.templateKind !== dto.templateKind) {
        await this.assertCanChangeTemplateKind(ruleSetId);
      }
      updateFields.templateKind = dto.templateKind;
    }
    if (dto.managingDepartment !== undefined) {
      updateFields.managingDepartment = dto.managingDepartment.trim();
    }
    if (dto.majorName !== undefined) {
      updateFields.majorName = dto.majorName.trim();
    }
    if (dto.majorCode !== undefined) {
      updateFields.majorCode = dto.majorCode.trim().toUpperCase();
    }
    if (dto.allowedCoordinatorIds !== undefined) {
      updateFields.allowedCoordinatorIds = dto.allowedCoordinatorIds;
    }

    if (Object.keys(updateFields).length === 0) {
      return this.read.getRuleSet(user, ruleSetId);
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const versionDocs = await this.versionModel
          .find({ scoringRuleSetId: ruleSetId })
          .select({ _id: 1, editingForActiveCycles: 1, status: 1 })
          .session(session)
          .lean()
          .exec();
        const publishedVersionIds = versionDocs
          .filter((v) => v.status === 'PUBLISHED' && !v.editingForActiveCycles)
          .map((v) => String(v._id));
        if (publishedVersionIds.length) {
          await backfillEndedCyclesSnapshotForVersions(
            publishedVersionIds,
            {
              cycleModel: this.evaluationCycleModel,
              ruleSetModel: this.ruleSetModel,
              ruleSetVersionModel: this.versionModel,
            },
            session,
          );
        }
        await this.ruleSetModel.updateOne({ _id: ruleSetId }, { $set: updateFields }, { session });
        await this.audit.createAudit(
          user,
          'UPDATE',
          'ScoringRuleSet',
          ruleSetId,
          { updatedFields: updateFields },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Bộ tiêu chí cùng tên đã tồn tại trong chương trình.');
      }
      throw error;
    } finally {
      await session.endSession();
    }

    return this.read.getRuleSet(user, ruleSetId);
  }

  private async assertCanChangeTemplateKind(ruleSetId: string): Promise<void> {
    const versions = await this.versionModel
      .find({ scoringRuleSetId: ruleSetId })
      .select({ versionNumber: 1, status: 1 })
      .lean()
      .exec();
    const isSingleInitialDraft =
      versions.length === 1 && versions[0].versionNumber === 1 && versions[0].status === 'DRAFT';
    if (!isSingleInitialDraft) {
      throw new ConflictException('Không thể đổi loại của bộ tiêu chí đã được phân loại.');
    }
  }

  private assertValidFormTemplate(template: Record<string, unknown>): void {
    if (!template || typeof template !== 'object' || Array.isArray(template)) {
      throw new BadRequestException('Mẫu đơn đăng ký không hợp lệ.');
    }
    const blocks = (template as { blocks?: unknown }).blocks;
    if (blocks !== undefined && !Array.isArray(blocks)) {
      throw new BadRequestException('Mẫu đơn đăng ký không hợp lệ: blocks phải là mảng.');
    }
  }

  async updateRuleSetFormTemplate(
    user: AuthUser,
    ruleSetId: string,
    template: Record<string, unknown>,
  ): Promise<RuleSetFormTemplateResponse> {
    await this.requireOwnedRuleSet(user, ruleSetId);
    this.assertValidFormTemplate(template);

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const publishedVersions = await this.versionModel
          .find({
            scoringRuleSetId: ruleSetId,
            status: 'PUBLISHED',
            editingForActiveCycles: { $ne: true },
          })
          .select({ _id: 1 })
          .session(session)
          .lean()
          .exec();
        if (publishedVersions.length) {
          await backfillEndedCyclesSnapshotForVersions(
            publishedVersions.map((v) => String(v._id)),
            {
              cycleModel: this.evaluationCycleModel,
              ruleSetModel: this.ruleSetModel,
              ruleSetVersionModel: this.versionModel,
            },
            session,
          );
        }
        await this.ruleSetModel.updateOne(
          { _id: ruleSetId },
          { $set: { applicationFormTemplate: template } },
          { session },
        );
        const latestDraft = await this.versionModel
          .findOne({ scoringRuleSetId: ruleSetId, status: 'DRAFT' })
          .select({ _id: 1 })
          .sort({ versionNumber: -1 })
          .session(session)
          .lean()
          .exec();
        if (latestDraft) {
          await this.versionModel.updateOne(
            { _id: latestDraft._id },
            { $set: { applicationFormTemplate: template, updatedAt: new Date() } },
            { session },
          );
        }
        await this.audit.createAudit(
          user,
          'UPDATE',
          'ScoringRuleSet',
          ruleSetId,
          { updatedFields: { applicationFormTemplate: true } },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return this.read.getRuleSetFormTemplate(user, ruleSetId);
  }

  async updateVersionFormTemplate(
    user: AuthUser,
    versionId: string,
    template: Record<string, unknown>,
  ): Promise<RuleSetFormTemplateResponse> {
    const version = await this.accessScope.requireEditableVersion(user, versionId);
    this.assertValidFormTemplate(template);

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        if (version.status === 'PUBLISHED' && !version.editingForActiveCycles) {
          await backfillEndedCyclesSnapshotForVersions(
            [versionId],
            {
              cycleModel: this.evaluationCycleModel,
              ruleSetModel: this.ruleSetModel,
              ruleSetVersionModel: this.versionModel,
            },
            session,
          );
        }
        await this.versionModel.updateOne(
          { _id: versionId },
          { $set: { applicationFormTemplate: template, updatedAt: new Date() } },
          { session },
        );
        if (version.versionNumber === 1) {
          await this.ruleSetModel.updateOne(
            { _id: version.scoringRuleSetId },
            { $set: { applicationFormTemplate: template } },
            { session },
          );
        }
        await this.audit.createAudit(
          user,
          'UPDATE',
          'ScoringRuleSetVersion',
          versionId,
          { updatedFields: { applicationFormTemplate: true } },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return this.read.getVersionFormTemplate(user, versionId);
  }
}
