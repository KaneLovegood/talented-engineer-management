import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { CRITERION_CATALOG } from '../criterion-catalog';
import type { UpdateCriterionDefinitionDto } from '../dto/criterion.dto';
import type { ListReusableCriteriaQueryDto } from '../dto/list-reusable-criteria-query.dto';
import type { ListReusableSourcesQueryDto } from '../dto/list-reusable-sources-query.dto';
import type { EvaluationCriterionDocument } from '../schemas/scoring-criteria.schema';
import type { ScoringRuleDocument } from '../schemas/scoring-rule.schema';
import { PublicationScope, type ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type {
  CriterionDefinitionResponse,
  EvaluationCriterionResponse,
  ReusableCriteriaListResponse,
  ReusableSourceListResponse,
  ReusableSourceSummary,
  ReusableSourceVersionsResponse,
} from '../scoring.types';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';
import type { CriterionInput } from './scoring-criterion-input';
import {
  mapCriterion,
  mapCriterionDefinition,
  mapReusableCriterion,
  mapReusableSource,
  mapRule,
  mapVersion,
  paginateReusableSources,
  pagination,
} from './scoring-mappers';
import type { ScoringReusableScope } from './scoring-reusable-scope';

/** Danh mục + nguồn tái sử dụng tiêu chí, tách từ scoring.service.ts (không đổi logic). */
export class ScoringReusable {
  constructor(
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    private readonly ruleModel: Model<ScoringRuleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly reusableScope: ScoringReusableScope,
    private readonly criterionInput: CriterionInput,
  ) {}

  getCriterionCatalog(user: AuthUser) {
    this.access.assertCriteriaManager(user);
    return CRITERION_CATALOG.map((category) => ({
      ...category,
      criterionTypes: category.criterionTypes.map((criterionType) => ({
        ...criterionType,
        allowedRuleTypes: [...criterionType.allowedRuleTypes],
        metrics: criterionType.metrics.map((metric) => ({ ...metric })),
      })),
    }));
  }

  async listCriterionDefinitions(user: AuthUser): Promise<CriterionDefinitionResponse[]> {
    this.access.assertCriteriaManager(user);
    const definitions = await this.criterionInput
      .achievementTypes()
      .find({
        isCriterionDefinition: true,
        ...this.reusableScope.criterionDefinitionScopeFilter(user),
      })
      .sort({ name: 1 })
      .lean()
      .exec();
    return definitions.map((definition) => mapCriterionDefinition(definition));
  }

  async updateCriterionDefinition(
    user: AuthUser,
    id: string,
    dto: UpdateCriterionDefinitionDto,
  ): Promise<CriterionDefinitionResponse> {
    this.access.assertCriteriaManager(user);
    const definition = await this.criterionInput
      .achievementTypes()
      .findOne({ _id: id, isCriterionDefinition: true, createdByUserId: user.id })
      .exec();
    if (!definition) {
      throw new NotFoundException('Không tìm thấy định nghĩa tiêu chí bạn có quyền chỉnh sửa.');
    }
    const fields = dto.fields
      ? this.criterionInput.normalizeInputSchema(dto.fields)
      : definition.attributesSchema;
    const publicationScope = dto.publicationScope ?? definition.publicationScope;
    if (publicationScope === PublicationScope.SECTOR && !user.majorCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công ngành để chia sẻ tiêu chí riêng.');
    }
    if (publicationScope === PublicationScope.DEPARTMENT && !user.facultyCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công khoa để chia sẻ tiêu chí riêng.');
    }
    if (dto.fields && !this.criterionInput.sameInputSchema(fields, definition.attributesSchema)) {
      definition.currentSchemaVersion += 1;
      definition.schemas = [
        ...(definition.schemas ?? []),
        { version: definition.currentSchemaVersion, fields },
      ];
      definition.attributesSchema = fields;
    }
    definition.name = dto.name?.trim() || definition.name;
    definition.description = dto.description?.trim() ?? definition.description;
    definition.publicationScope = publicationScope;
    definition.majorCode = publicationScope === PublicationScope.SECTOR ? user.majorCodes[0] : null;
    definition.facultyCode =
      publicationScope === PublicationScope.DEPARTMENT ? user.facultyCodes[0] : null;
    await definition.save();
    return mapCriterionDefinition(definition.toObject());
  }

  async listReusableSources(
    user: AuthUser,
    query: ListReusableSourcesQueryDto,
  ): Promise<ReusableSourceListResponse> {
    this.access.assertCriteriaManager(user);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filters: Array<Record<string, unknown>> = [
      { deletedAt: null, isSystemTemplate: query.kind === 'SYSTEM' },
    ];
    if (query.kind === 'RULE_SET') {
      filters.push(await this.accessScope.getRuleSetScopeFilter(user));
    }
    if (query.excludeRuleSetId?.trim()) {
      filters.push({ _id: { $ne: query.excludeRuleSetId.trim() } });
    }
    if (query.search?.trim()) {
      const search = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchingProgramIds = await this.programModel
        .find({ $or: [{ code: search }, { entryCohortCode: search }, { name: search }] })
        .select({ entryCohortCode: 1 })
        .lean()
        .exec();
      filters.push({
        $or: [
          { name: search },
          {
            entryCohortCode: { $in: matchingProgramIds.map((program) => program.entryCohortCode) },
          },
          { templateCode: search },
          { templateKind: search },
          { majorCode: search },
          { majorName: search },
        ],
      });
    }
    const sources = await this.ruleSetModel
      .find({ $and: filters })
      .select({
        _id: 1,
        allowedCoordinatorIds: 1,
        isSystemTemplate: 1,
        majorCode: 1,
        name: 1,
        ownerMajorHeadId: 1,
        entryCohortCode: 1,
        templateKind: 1,
      })
      .sort({ name: 1, _id: 1 })
      .lean()
      .exec();
    if (!sources.length) {
      return paginateReusableSources([], page, limit);
    }

    const [versions, programLinkedRuleSetIds] = await Promise.all([
      this.versionModel
        .find({
          scoringRuleSetId: { $in: sources.map((source) => source._id) },
          status: { $ne: 'ARCHIVED' },
        })
        .sort({ versionNumber: -1 })
        .lean()
        .exec(),
      this.accessScope.getProgramLinkedRuleSetIds(user),
    ]);
    const criterionCountByVersionId = new Map<string, number>();
    for (const version of versions) {
      const count = await this.criterionModel
        .countDocuments({ scoringRuleSetVersionId: version._id })
        .exec();
      criterionCountByVersionId.set(String(version._id), count);
    }
    const versionsBySource = new Map<string, Array<(typeof versions)[number]>>();
    for (const version of versions) {
      const items = versionsBySource.get(version.scoringRuleSetId) ?? [];
      items.push(version);
      versionsBySource.set(version.scoringRuleSetId, items);
    }
    const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const reusableSources: ReusableSourceSummary[] = [];
    for (const source of sources) {
      const sourceVersions = versionsBySource.get(source._id) ?? [];
      const canManage = source.isSystemTemplate
        ? isSysAdmin
        : await this.accessScope.isRuleSetManageableByUser(user, source, programLinkedRuleSetIds);
      const reusableVersions = source.isSystemTemplate
        ? sourceVersions
            .filter((version) =>
              isSysAdmin ? version.status !== 'ARCHIVED' : version.status === 'PUBLISHED',
            )
            .slice(0, 1)
        : sourceVersions.filter((version) => canManage || version.status === 'PUBLISHED');
      if (reusableVersions.length) {
        const criterionCount = reusableVersions.reduce(
          (sum, version) => sum + (criterionCountByVersionId.get(String(version._id)) ?? 0),
          0,
        );
        if (criterionCount <= 0) {
          continue;
        }
        reusableSources.push(mapReusableSource(source, criterionCount));
      }
    }
    return paginateReusableSources(reusableSources, page, limit);
  }

  async listReusableSourceVersions(
    user: AuthUser,
    sourceId: string,
    excludeVersionId?: string,
  ): Promise<ReusableSourceVersionsResponse> {
    this.access.assertCriteriaManager(user);
    const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const source = await this.reusableScope.requireReusableSource(user, sourceId);
    const canManage = source.isSystemTemplate
      ? isSysAdmin
      : await this.accessScope.isRuleSetManageableByUser(user, source);
    const versions = await this.versionModel
      .find({
        scoringRuleSetId: sourceId,
        status: source.isSystemTemplate && !isSysAdmin ? 'PUBLISHED' : { $ne: 'ARCHIVED' },
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    const reusableVersions = (source.isSystemTemplate ? versions.slice(0, 1) : versions).filter(
      (version) =>
        version._id !== excludeVersionId && (canManage || version.status === 'PUBLISHED'),
    );
    return {
      source: mapReusableSource(source),
      items: reusableVersions.map((version) => mapVersion(version)),
    };
  }

  async listReusableCriteria(
    user: AuthUser,
    versionId: string,
    query: ListReusableCriteriaQueryDto,
  ): Promise<ReusableCriteriaListResponse> {
    await this.reusableScope.requireReusableDiscoveryVersion(user, versionId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;
    const filter = { scoringRuleSetVersionId: versionId };
    const [criteria, total] = await Promise.all([
      this.criterionModel
        .find(filter)
        .sort({ createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.criterionModel.countDocuments(filter).exec(),
    ]);
    const sourceIds = [
      ...new Set(criteria.map((criterion) => criterion.rulesSourceCriterionId ?? criterion._id)),
    ];
    const counts = sourceIds.length
      ? await this.ruleModel
          .aggregate<{ _id: string; count: number }>([
            { $match: { evaluationCriterionId: { $in: sourceIds } } },
            { $group: { _id: '$evaluationCriterionId', count: { $sum: 1 } } },
          ])
          .exec()
      : [];
    const countsBySource = new Map(counts.map((count) => [count._id, count.count]));
    return {
      items: criteria.map((criterion) =>
        mapReusableCriterion(
          criterion,
          countsBySource.get(criterion.rulesSourceCriterionId ?? criterion._id) ?? 0,
        ),
      ),
      pagination: pagination(page, limit, total),
    };
  }

  async getReusableCriterion(
    user: AuthUser,
    criterionId: string,
  ): Promise<EvaluationCriterionResponse> {
    this.access.assertCriteriaManager(user);
    const criterion = await this.criterionModel.findById(criterionId).lean().exec();
    if (!criterion) {
      throw new NotFoundException('KhÃ´ng tÃ¬m tháº¥y tiÃªu chÃ­ nguá»“n.');
    }
    await this.reusableScope.requireReusableDiscoveryVersion(
      user,
      criterion.scoringRuleSetVersionId,
    );
    const sourceCriterionId = criterion.rulesSourceCriterionId ?? criterion._id;
    const rules = await this.ruleModel
      .find({ evaluationCriterionId: sourceCriterionId })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return mapCriterion(
      criterion,
      rules.map((rule) => mapRule(rule)),
    );
  }
}
