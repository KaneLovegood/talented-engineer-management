import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { type Connection, type Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import type { CreateRuleSetDto } from '../dto/create-rule-set.dto';
import type { UpdateRuleSetDto } from '../dto/update-rule-set.dto';
import type { EvaluationCriterionDocument } from '../schemas/scoring-criteria.schema';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type { RuleSetFormTemplateResponse, ScoringRuleSetResponse } from '../scoring.types';
import { DEFAULT_ROLE_LABELS, type ScoringAccess } from './scoring-access';
import type { ScoringAudit } from './scoring-audit';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import type { ScoringReusableScope } from './scoring-reusable-scope';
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
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    private readonly access: ScoringAccess,
    private readonly reusableScope: ScoringReusableScope,
    private readonly snapshot: CriterionSnapshot,
    private readonly audit: ScoringAudit,
    private readonly read: RuleSetsRead,
    private readonly requireOwnedRuleSet: (
      user: AuthUser,
      id: string,
    ) => Promise<ScoringRuleSetDocument>,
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
    if (reuseCriterionIds.length && dto.systemCriteriaProfileId) {
      throw new BadRequestException(
        'Chỉ được chọn một nguồn tiêu chí: bộ tiêu chí cá nhân hoặc mẫu hệ thống.',
      );
    }
    const sourceCriteria = reuseCriterionIds.length
      ? await this.criterionModel
          .find({ _id: { $in: reuseCriterionIds } })
          .lean()
          .exec()
      : [];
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
            },
          ],
          { session },
        );
        await this.versionModel.create(
          [
            {
              _id: versionId,
              scoringRuleSetId: ruleSetId,
              versionNumber: 1,
              status: 'DRAFT',
              scoringPolicy: 'SUBMITTED_ONLY',
            },
          ],
          { session },
        );
        for (const sourceCriterion of sourceCriteria) {
          await this.snapshot.createCriterionSnapshot(sourceCriterion, versionId, session);
        }
        for (const systemItem of systemItems) {
          await this.criterionModel.create(
            [
              {
                _id: uuidv7(),
                scoringRuleSetVersionId: versionId,
                code: systemItem.code,
                name: systemItem.name,
                description: this.snapshot.systemCriterionDescription(systemItem),
                maxScore: Types.Decimal128.fromString('0'),
                weight: Types.Decimal128.fromString('1'),
              },
            ],
            { session },
          );
        }
        await this.audit.createAudit(
          user,
          'CREATE',
          'ScoringRuleSet',
          ruleSetId,
          {
            reusedCriterionIds: reuseCriterionIds,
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
        throw new ConflictException('Không thể đổi loại của bộ tiêu chí đã được phân loại.');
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

  async updateRuleSetFormTemplate(
    user: AuthUser,
    ruleSetId: string,
    template: Record<string, unknown>,
  ): Promise<RuleSetFormTemplateResponse> {
    await this.requireOwnedRuleSet(user, ruleSetId);
    if (!template || typeof template !== 'object' || Array.isArray(template)) {
      throw new BadRequestException('Mẫu đơn đăng ký không hợp lệ.');
    }
    const blocks = (template as { blocks?: unknown }).blocks;
    if (blocks !== undefined && !Array.isArray(blocks)) {
      throw new BadRequestException('Mẫu đơn đăng ký không hợp lệ: blocks phải là mảng.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.updateOne(
          { _id: ruleSetId },
          { $set: { applicationFormTemplate: template } },
          { session },
        );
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
}
