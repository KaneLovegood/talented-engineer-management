import { BadRequestException, ConflictException } from '@nestjs/common';
import { type Connection, type Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AchievementAttributeField } from '../../achievements/achievement.types';
import type { AuthUser } from '../../auth/auth.types';
import type { CopyCriteriaOptions } from '../dto/copy-criteria.dto';
import type { CriterionDto, PatchCriterionDto } from '../dto/criterion.dto';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type {
  EmbeddedEvaluationCriterion,
  ScoringRuleSetVersionDocument,
} from '../schemas/scoring-set-version.schema';
import type { EvaluationCriterionResponse } from '../scoring.types';
import type { ScoringValidatorService } from '../scoring-validator.service';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { ScoringAudit } from './scoring-audit';
import {
  applyCopiedFormTemplate,
  assertCopyCriteriaNoDuplicates,
  resolveCopyCriteriaBundle,
} from './scoring-criteria-copy-helper';
import type { CriterionInput } from './scoring-criterion-input';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import { parseLibraryCriterionId, type ScoringLibraryReusable } from './scoring-library-reusable';
import type { ScoringReusableScope } from './scoring-reusable-scope';
import type { ScoringVersions } from './scoring-versions';

/** CRUD tiêu chí trong phiên bản, tách từ scoring.service.ts. */
export class CriteriaWrite {
  constructor(
    private readonly connection: Connection,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly accessScope: ScoringAccessScope,
    private readonly validator: ScoringValidatorService,
    private readonly criterionInput: CriterionInput,
    private readonly reusableScope: ScoringReusableScope,
    private readonly snapshot: CriterionSnapshot,
    private readonly audit: ScoringAudit,
    private readonly versions: ScoringVersions,
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly libraryReusable?: ScoringLibraryReusable,
  ) {}

  async createCriterion(
    user: AuthUser,
    versionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const version = await this.accessScope.requireEditableVersion(user, versionId);
    if (!dto.inputDefinition || !dto.scoring) {
      throw new BadRequestException('Tiêu chí cần có form và cấu hình chấm điểm.');
    }
    this.validator.validateCriterion(dto);
    const criterionId = uuidv7();
    const criterionTypeCode = dto.criterionTypeCode?.trim().toUpperCase() ?? null;
    const existingCriteria = version.criteria ?? [];
    if (existingCriteria.some((item) => item.code === criterionId)) {
      throw new ConflictException('Mã tiêu chí đã tồn tại trong phiên bản.');
    }
    if (
      criterionTypeCode &&
      existingCriteria.some((item) => item.criterionTypeCode === criterionTypeCode)
    ) {
      throw new ConflictException('Loại tiêu chí này đã được thêm vào phiên bản hiện tại.');
    }
    const now = new Date();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const input = await this.criterionInput.resolveLocalCriterionInput(user, dto, session);
        const embeddedCriterion: EmbeddedEvaluationCriterion = {
          _id: criterionId,
          code: criterionId,
          categoryCode: dto.categoryCode?.trim().toUpperCase() ?? null,
          criterionTypeCode,
          achievementTypeId: input.achievementTypeId,
          inputSchema: input.schema,
          scoring: dto.scoring!,
          formLayout: (dto.formLayout as EmbeddedEvaluationCriterion['formLayout']) ?? null,
          templateCode: dto.templateCode?.trim().toUpperCase() ?? null,
          name: dto.name.trim(),
          description: dto.description.trim(),
          maxScore: Types.Decimal128.fromString(String(dto.maxScore)),
          weight: Types.Decimal128.fromString(String(dto.weight ?? 1)),
          isMandatory: dto.isMandatory ?? false,
          allowMultipleEvidence:
            dto.allowMultipleEvidence ?? dto.inputDefinition?.allowMultipleEvidence ?? false,
          gpaConfig: null,
          creditConfig: null,
          professionalTrainingConfig: null,
          rulesContentHash: null,
          rulesSourceCriterionId: null,
          rules: [],
          createdAt: now,
          updatedAt: now,
        };
        await this.versionModel.updateOne(
          { _id: versionId },
          { $push: { criteria: embeddedCriterion } },
          { session },
        );
        await this.versions.touchVersion(version._id, session);
        await this.audit.createAudit(
          user,
          'CREATE',
          'EvaluationCriterion',
          criterionId,
          { achievementTypeId: input.achievementTypeId, isMandatory: dto.isMandatory ?? false },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Mã tiêu chí đã tồn tại trong phiên bản.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.versions.listCriteria(user, versionId)).find(
      (item) => item.id === criterionId,
    )!;
  }

  async copyCriteria(
    user: AuthUser,
    targetVersionId: string,
    criterionIds: string[],
    options: CopyCriteriaOptions = {},
  ): Promise<EvaluationCriterionResponse[]> {
    const targetVersion = await this.accessScope.requireEditableVersion(user, targetVersionId);
    const shouldTryLibraryCopy = Boolean(
      this.libraryReusable &&
      (criterionIds.some((id) => parseLibraryCriterionId(id) !== null) ||
        (options.copyFormTemplate &&
          options.sourceVersionId &&
          (await this.libraryReusable.findVisibleTemplate(user, options.sourceVersionId)))),
    );
    if (shouldTryLibraryCopy && this.libraryReusable) {
      return this.copyCriteriaFromLibrary(user, targetVersion, criterionIds, options);
    }

    const { formTemplate, sourceCriteria } = await resolveCopyCriteriaBundle(
      this.versionModel,
      this.reusableScope,
      user,
      criterionIds,
      options,
    );
    assertCopyCriteriaNoDuplicates(targetVersion.criteria ?? [], sourceCriteria);

    const copiedCriterionIds: string[] = [];
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        for (const sourceCriterion of sourceCriteria) {
          copiedCriterionIds.push(
            await this.snapshot.createCriterionSnapshot(sourceCriterion, targetVersionId, session),
          );
        }
        if (formTemplate) {
          await applyCopiedFormTemplate({
            audit: this.audit,
            formTemplate,
            ruleSetModel: this.ruleSetModel,
            session,
            sourceVersionId: options.sourceVersionId,
            targetVersion,
            user,
            versionModel: this.versionModel,
          });
        }
        await this.versions.touchVersion(targetVersionId, session);
        await this.audit.createAudit(
          user,
          'COPY',
          'ScoringRuleSetVersion',
          targetVersionId,
          {
            sourceCriterionIds: sourceCriteria.map((item) => item._id),
            copiedCriterionIds,
            copyFormTemplate: options.copyFormTemplate ?? false,
          },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Một hoặc nhiều tiêu chí đã tồn tại trong bộ tiêu chí đích.');
      }
      throw error;
    } finally {
      await session.endSession();
    }

    const targetCriteria = await this.versions.listCriteria(user, targetVersionId);
    return targetCriteria.filter((criterion) => copiedCriterionIds.includes(criterion.id));
  }

  private async copyCriteriaFromLibrary(
    user: AuthUser,
    targetVersion: ScoringRuleSetVersionDocument,
    criterionIds: string[],
    options: CopyCriteriaOptions,
  ): Promise<EvaluationCriterionResponse[]> {
    const copiedCriterionIds: string[] = [];
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const bundle = await this.libraryReusable!.prepareCopyBundle(
          user,
          criterionIds,
          options,
          session,
        );
        if (!bundle) {
          throw new BadRequestException('Không tìm thấy nguồn sao chép trong thư viện mẫu.');
        }
        assertCopyCriteriaNoDuplicates(targetVersion.criteria ?? [], bundle.builtCriteria);
        await this.versionModel.updateOne(
          { _id: targetVersion._id },
          { $push: { criteria: { $each: bundle.builtCriteria } } },
          { session },
        );
        copiedCriterionIds.push(...bundle.builtCriteria.map((item) => item._id));
        if (bundle.formTemplate) {
          await applyCopiedFormTemplate({
            audit: this.audit,
            formTemplate: bundle.formTemplate,
            ruleSetModel: this.ruleSetModel,
            session,
            sourceVersionId: options.sourceVersionId,
            targetVersion,
            user,
            versionModel: this.versionModel,
          });
        }
        await this.versions.touchVersion(targetVersion._id, session);
        await this.audit.createAudit(
          user,
          'COPY',
          'ScoringRuleSetVersion',
          targetVersion._id,
          {
            sourceCriterionIds: bundle.sourceCriterionIds,
            copiedCriterionIds,
            copyFormTemplate: options.copyFormTemplate ?? false,
          },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Một hoặc nhiều tiêu chí đã tồn tại trong bộ tiêu chí đích.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.versions.listCriteria(user, targetVersion._id)).filter((c) =>
      copiedCriterionIds.includes(c.id),
    );
  }

  async updateCriterion(
    user: AuthUser,
    criterionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const criterion = await this.reusableScope.requireOwnedCriterion(user, criterionId);
    await this.accessScope.requireEditableVersion(user, criterion.scoringRuleSetVersionId);
    if (!dto.inputDefinition || !dto.scoring) {
      throw new BadRequestException('Tiêu chí cần có form và cấu hình chấm điểm.');
    }
    this.validator.validateCriterion(dto);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const input = await this.criterionInput.resolveLocalCriterionInput(
          user,
          dto,
          session,
          criterion.achievementTypeId,
          criterion.inputSchema,
        );

        await this.versionModel.updateOne(
          { _id: criterion.scoringRuleSetVersionId, 'criteria._id': criterionId },
          {
            $set: {
              'criteria.$.code': criterion.code,
              'criteria.$.name': dto.name.trim(),
              'criteria.$.description': dto.description.trim(),
              'criteria.$.maxScore': Types.Decimal128.fromString(String(dto.maxScore)),
              'criteria.$.weight': Types.Decimal128.fromString(String(dto.weight ?? 1)),
              'criteria.$.isMandatory': dto.isMandatory ?? criterion.isMandatory,
              'criteria.$.allowMultipleEvidence':
                dto.allowMultipleEvidence ??
                dto.inputDefinition?.allowMultipleEvidence ??
                criterion.allowMultipleEvidence ??
                false,
              'criteria.$.achievementTypeId': input.achievementTypeId,
              'criteria.$.inputSchema': input.schema,
              'criteria.$.scoring': dto.scoring,
              'criteria.$.formLayout':
                dto.formLayout !== undefined ? dto.formLayout : (criterion.formLayout ?? null),
              'criteria.$.templateCode': dto.templateCode?.trim().toUpperCase() ?? null,
              'criteria.$.updatedAt': new Date(),
            },
          },
          { session },
        );
        await this.versions.touchVersion(criterion.scoringRuleSetVersionId, session);
        await this.audit.createAudit(
          user,
          'UPDATE',
          'EvaluationCriterion',
          criterionId,
          { isMandatory: dto.isMandatory ?? criterion.isMandatory },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Mã tiêu chí đã tồn tại trong phiên bản.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.versions.listCriteria(user, criterion.scoringRuleSetVersionId)).find(
      (item) => item.id === criterionId,
    )!;
  }

  async patchCriterion(
    user: AuthUser,
    criterionId: string,
    dto: PatchCriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const criterion = await this.reusableScope.requireOwnedCriterion(user, criterionId);
    await this.accessScope.requireEditableVersion(user, criterion.scoringRuleSetVersionId);

    if (dto.inputDefinition || dto.scoring) {
      const mergedInputDefinition = dto.inputDefinition ?? {
        fields: criterion.inputSchema ?? [],
        allowMultipleEvidence: criterion.allowMultipleEvidence ?? false,
      };
      const mergedScoring = dto.scoring ?? criterion.scoring ?? { groups: [] };
      const mergedCriterionDto: CriterionDto = {
        name: dto.name?.trim() || criterion.name,
        description: dto.description?.trim() || criterion.description,
        maxScore: dto.maxScore !== undefined ? dto.maxScore : Number(criterion.maxScore.toString()),
        weight: dto.weight !== undefined ? dto.weight : Number(criterion.weight?.toString() ?? 1),
        isMandatory:
          dto.isMandatory !== undefined ? dto.isMandatory : (criterion.isMandatory ?? false),
        allowMultipleEvidence:
          dto.allowMultipleEvidence !== undefined
            ? dto.allowMultipleEvidence
            : (criterion.allowMultipleEvidence ?? false),
        templateCode: dto.templateCode !== undefined ? dto.templateCode : criterion.templateCode,
        inputDefinition: mergedInputDefinition,
        scoring: mergedScoring,
        formLayout: dto.formLayout !== undefined ? dto.formLayout : criterion.formLayout,
        rules: [],
      };
      this.validator.validateCriterion(mergedCriterionDto);
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        let input: { achievementTypeId: string | null; schema: AchievementAttributeField[] } = {
          achievementTypeId: criterion.achievementTypeId,
          schema: criterion.inputSchema ?? [],
        };

        if (dto.inputDefinition) {
          const mergedDtoForInput: CriterionDto = {
            name: dto.name?.trim() || criterion.name,
            description: dto.description?.trim() || criterion.description,
            maxScore:
              dto.maxScore !== undefined ? dto.maxScore : Number(criterion.maxScore.toString()),
            weight:
              dto.weight !== undefined ? dto.weight : Number(criterion.weight?.toString() ?? 1),
            inputDefinition: dto.inputDefinition,
            scoring: dto.scoring ?? criterion.scoring ?? { groups: [] },
            rules: [],
          };
          input = await this.criterionInput.resolveLocalCriterionInput(
            user,
            mergedDtoForInput,
            session,
            criterion.achievementTypeId,
            criterion.inputSchema,
          );
        }

        const updateFields: Record<string, unknown> = {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.maxScore !== undefined
            ? { maxScore: Types.Decimal128.fromString(String(dto.maxScore)) }
            : {}),
          ...(dto.weight !== undefined
            ? { weight: Types.Decimal128.fromString(String(dto.weight)) }
            : {}),
          ...(dto.isMandatory !== undefined ? { isMandatory: dto.isMandatory } : {}),
          ...(dto.allowMultipleEvidence !== undefined
            ? { allowMultipleEvidence: dto.allowMultipleEvidence }
            : dto.inputDefinition?.allowMultipleEvidence !== undefined
              ? { allowMultipleEvidence: dto.inputDefinition.allowMultipleEvidence }
              : {}),
          ...(dto.templateCode !== undefined
            ? { templateCode: dto.templateCode?.trim().toUpperCase() ?? null }
            : {}),
          ...(dto.formLayout !== undefined ? { formLayout: dto.formLayout } : {}),
          ...(dto.scoring !== undefined ? { scoring: dto.scoring } : {}),
          ...(dto.inputDefinition !== undefined
            ? { achievementTypeId: input.achievementTypeId, inputSchema: input.schema }
            : {}),
        };

        if (Object.keys(updateFields).length > 0) {
          const embeddedUpdateFields: Record<string, unknown> = {
            'criteria.$.updatedAt': new Date(),
            ...Object.fromEntries(
              Object.entries(updateFields).map(([key, value]) => [`criteria.$.${key}`, value]),
            ),
          };
          await this.versionModel.updateOne(
            { _id: criterion.scoringRuleSetVersionId, 'criteria._id': criterionId },
            { $set: embeddedUpdateFields },
            { session },
          );
          await this.versions.touchVersion(criterion.scoringRuleSetVersionId, session);
          await this.audit.createAudit(
            user,
            'UPDATE',
            'EvaluationCriterion',
            criterionId,
            {
              isMandatory: updateFields.isMandatory ?? criterion.isMandatory,
              patchedFields: Object.keys(updateFields),
            },
            session,
          );
        }
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Mã tiêu chí đã tồn tại trong phiên bản.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    return (await this.versions.listCriteria(user, criterion.scoringRuleSetVersionId)).find(
      (item) => item.id === criterionId,
    )!;
  }

  async deleteCriterion(user: AuthUser, criterionId: string): Promise<null> {
    const criterion = await this.reusableScope.requireOwnedCriterion(user, criterionId);
    const version = await this.accessScope.requireEditableVersion(
      user,
      criterion.scoringRuleSetVersionId,
    );
    if (
      version.status === 'PUBLISHED' &&
      !(version.criteria ?? []).some((item) => item._id !== criterionId)
    ) {
      throw new ConflictException(
        'Phiên bản đã công bố cần ít nhất một tiêu chí. Hãy xóa cả phiên bản nếu không còn dùng đến.',
      );
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.snapshot.deleteCriteriaWithOwnershipTransfer([criterionId], session);
        await this.versions.touchVersion(criterion.scoringRuleSetVersionId, session);
        await this.audit.createAudit(
          user,
          'DELETE',
          'EvaluationCriterion',
          criterionId,
          {},
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return null;
  }
}
