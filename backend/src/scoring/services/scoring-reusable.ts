import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { CRITERION_CATALOG } from '../criterion-catalog';
import type { UpdateCriterionDefinitionDto } from '../dto/criterion.dto';
import type { ListReusableCriteriaQueryDto } from '../dto/list-reusable-criteria-query.dto';
import type { ListReusableSourcesQueryDto } from '../dto/list-reusable-sources-query.dto';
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
import { parseLibraryCriterionId, type ScoringLibraryReusable } from './scoring-library-reusable';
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

/** Danh mục + nguồn tái sử dụng tiêu chí, tách từ scoring.service.ts. */
export class ScoringReusable {
  constructor(
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
    private readonly reusableScope: ScoringReusableScope,
    private readonly criterionInput: CriterionInput,
    private readonly libraryReusable?: ScoringLibraryReusable,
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
        applicationFormTemplate: 1,
        canAnyoneComment: 1,
        canAnyoneEdit: 1,
        commenterCodes: 1,
        description: 1,
        editorCodes: 1,
        isSystemTemplate: 1,
        majorCode: 1,
        majorName: 1,
        managingDepartment: 1,
        name: 1,
        ownerMajorHeadId: 1,
        entryCohortCode: 1,
        publicationScope: 1,
        templateKind: 1,
      })
      .sort({ name: 1, _id: 1 })
      .lean()
      .exec();

    const librarySources =
      query.kind === 'SYSTEM' && this.libraryReusable
        ? await this.libraryReusable.listCriteriaSources(user, query.search)
        : [];

    if (!sources.length) {
      return paginateReusableSources(librarySources, page, limit);
    }

    const [versions, userOrgScope] = await Promise.all([
      this.versionModel
        .find({
          scoringRuleSetId: { $in: sources.map((source) => source._id) },
          status: { $ne: 'ARCHIVED' },
        })
        .sort({ versionNumber: -1 })
        .lean()
        .exec(),
      this.accessScope.getUserOrganizationScope(user),
    ]);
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
        : await this.accessScope.isRuleSetManageableByUser(user, source, userOrgScope);
      const reusableVersions = source.isSystemTemplate
        ? sourceVersions
            .filter((version) =>
              isSysAdmin ? version.status !== 'ARCHIVED' : version.status === 'PUBLISHED',
            )
            .slice(0, 1)
        : sourceVersions.filter((version) => canManage || version.status === 'PUBLISHED');
      if (reusableVersions.length) {
        const criterionCount = reusableVersions.reduce(
          (sum, version) => sum + (version.criteria?.length ?? 0),
          0,
        );
        if (criterionCount <= 0) {
          continue;
        }
        const hasFormTemplate = Boolean(
          reusableVersions[0]?.applicationFormTemplate ?? source.applicationFormTemplate,
        );
        reusableSources.push(mapReusableSource(source, criterionCount, hasFormTemplate));
      }
    }
    const merged = librarySources.length
      ? [...librarySources, ...reusableSources].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      : reusableSources;
    return paginateReusableSources(merged, page, limit);
  }

  async listReusableSourceVersions(
    user: AuthUser,
    sourceId: string,
    excludeVersionId?: string,
  ): Promise<ReusableSourceVersionsResponse> {
    this.access.assertCriteriaManager(user);
    const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    let source: ScoringRuleSetDocument;
    try {
      source = await this.reusableScope.requireReusableSource(user, sourceId);
    } catch (error) {
      if (error instanceof NotFoundException && this.libraryReusable) {
        const template = await this.libraryReusable.findVisibleTemplate(user, sourceId);
        if (template) {
          return this.libraryReusable.mapSourceVersions(template);
        }
      }
      throw error;
    }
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
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    let version: ScoringRuleSetVersionDocument;
    try {
      version = await this.reusableScope.requireReusableDiscoveryVersion(user, versionId);
    } catch (error) {
      if (error instanceof NotFoundException && this.libraryReusable) {
        const template = await this.libraryReusable.findVisibleTemplate(user, versionId);
        if (template) {
          return this.libraryReusable.listTemplateCriteria(template, page, limit);
        }
      }
      throw error;
    }
    const skip = (page - 1) * limit;
    const allCriteria = [...(version.criteria ?? [])].sort((a, b) => {
      const timeDiff = new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime();
      return timeDiff !== 0 ? timeDiff : a._id.localeCompare(b._id);
    });
    const total = allCriteria.length;
    const criteria = allCriteria.slice(skip, skip + limit);
    return {
      items: criteria.map((criterion) =>
        mapReusableCriterion(criterion, (criterion.rules ?? []).length, version._id),
      ),
      pagination: pagination(page, limit, total),
    };
  }

  async getReusableCriterion(
    user: AuthUser,
    criterionId: string,
  ): Promise<EvaluationCriterionResponse> {
    this.access.assertCriteriaManager(user);
    if (parseLibraryCriterionId(criterionId) && this.libraryReusable) {
      return this.libraryReusable.getCriterionDetail(user, criterionId);
    }
    const version = await this.versionModel.findOne({ 'criteria._id': criterionId }).lean().exec();
    const criterion = version?.criteria?.find((item) => item._id === criterionId);
    if (!version || !criterion) {
      throw new NotFoundException('Không tìm thấy tiêu chí nguồn.');
    }
    await this.reusableScope.requireReusableDiscoveryVersion(user, version._id);
    let sourceRules = criterion.rules ?? [];
    if (criterion.rulesSourceCriterionId) {
      const sourceVersion = await this.versionModel
        .findOne({ 'criteria._id': criterion.rulesSourceCriterionId })
        .select({ criteria: 1 })
        .lean()
        .exec();
      const sourceCriterion = sourceVersion?.criteria?.find(
        (item) => item._id === criterion.rulesSourceCriterionId,
      );
      if (sourceCriterion) {
        sourceRules = sourceCriterion.rules ?? [];
      }
    }
    const sortedRules = [...sourceRules].sort(
      (a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime(),
    );
    return mapCriterion(
      criterion,
      sortedRules.map((rule) => mapRule(rule)),
      version._id,
    );
  }
}
