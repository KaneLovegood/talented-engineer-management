import { createHash } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { type ClientSession, type Connection, type Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type {
  AchievementAttributeField,
  AttributeFieldValidation,
} from '../achievements/achievement.types';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../achievements/schemas/achievement-type.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { ValidationDomainError } from '../common/errors/domain.error';
import { ErrorCode } from '../common/errors/error-code';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import { type FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { type MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import {
  CRITERION_CATALOG,
  type CriterionTypeDefinition,
  findCriterionType,
} from './criterion-catalog';
import { CreateRuleSetDto } from './dto/create-rule-set.dto';
import { CreateSystemTemplateDto } from './dto/create-system-template.dto';
import {
  CriterionDto,
  type CriterionInputDefinitionDto,
  PatchCriterionDto,
  type UpdateCriterionDefinitionDto,
} from './dto/criterion.dto';
import { DelegateCoordinatorsDto } from './dto/delegate-coordinators.dto';
import { ListReusableCriteriaQueryDto } from './dto/list-reusable-criteria-query.dto';
import { ListReusableSourcesQueryDto } from './dto/list-reusable-sources-query.dto';
import { ListRuleSetsQueryDto } from './dto/list-rule-sets-query.dto';
import { UpdateRuleSetDto } from './dto/update-rule-set.dto';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from './schemas/scoring-criteria.schema';
import { type ScoringRuleDocument, ScoringRuleEntity } from './schemas/scoring-rule.schema';
import {
  PublicationScope,
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from './schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from './schemas/scoring-set-version.schema';
import {
  type CriterionCatalogResponse,
  type CriterionDefinitionResponse,
  type EvaluationCriterionResponse,
  type ReusableCriteriaListResponse,
  type ReusableCriterionSummary,
  type ReusableSourceKind,
  type ReusableSourceListResponse,
  type ReusableSourceSummary,
  type ReusableSourceVersionsResponse,
  type RuleSetFormTemplateResponse,
  RuleSetLifecycle,
  type RuleSetVersionResponse,
  type RuleSetVersionUsage,
  type ScoringRuleResponse,
  type ScoringRuleSetListResponse,
  type ScoringRuleSetResponse,
  type SystemScoringTemplateResponse,
} from './scoring.types';
import { ScoringValidatorService } from './scoring-validator.service';

const DEFAULT_ROLE_LABELS: Record<string, string> = {
  STUDENT: 'Sinh viên',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  KSTN_PROGRAM_COORDINATOR: 'Chủ nhiệm chương trình KSTN',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  FACULTY_ADMINISTRATOR: 'Quản trị viên Khoa',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

const SYSTEM_ACHIEVEMENT_TYPE_CODES: Record<string, string> = {
  COMPETITION_AWARD: 'COMPETITION_AWARD',
  CONDUCT_SCORE: 'CONDUCT_SCORE',
  CREDIT_REGULATION: 'ACADEMIC_TRANSCRIPT',
  EXTRACURRICULAR_ACTIVITY: 'EXTRACURRICULAR_ACTIVITY',
  FOREIGN_LANGUAGE_CERTIFICATE: 'FOREIGN_LANGUAGE_CERTIFICATE',
  GPA: 'ACADEMIC_TRANSCRIPT',
  PROFESSIONAL_TRAINING: 'PROFESSIONAL_TRAINING',
  SCIENTIFIC_PUBLICATION: 'SCIENTIFIC_PUBLICATION',
};

interface UserOrganizationScope {
  departmentNames: string[];
  facultyCodes: string[];
  majorCodes: string[];
}

interface ResolvedPublicationMetadata {
  publicationScope: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
}

@Injectable()
export class ScoringService {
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
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(ScoringRuleEntity.name)
    private readonly ruleModel: Model<ScoringRuleDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly validator: ScoringValidatorService,
  ) {}

  getCriterionCatalog(user: AuthUser): CriterionCatalogResponse[] {
    this.assertCriteriaManager(user);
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
    this.assertCriteriaManager(user);
    const definitions = await this.achievementTypes()
      .find({ isCriterionDefinition: true, ...this.criterionDefinitionScopeFilter(user) })
      .sort({ name: 1 })
      .lean()
      .exec();
    return definitions.map((definition) => this.mapCriterionDefinition(definition));
  }

  async updateCriterionDefinition(
    user: AuthUser,
    id: string,
    dto: UpdateCriterionDefinitionDto,
  ): Promise<CriterionDefinitionResponse> {
    this.assertCriteriaManager(user);
    const definition = await this.achievementTypes()
      .findOne({ _id: id, isCriterionDefinition: true, createdByUserId: user.id })
      .exec();
    if (!definition) {
      throw new NotFoundException('Không tìm thấy định nghĩa tiêu chí bạn có quyền chỉnh sửa.');
    }
    const fields = dto.fields ? this.normalizeInputSchema(dto.fields) : definition.attributesSchema;
    const publicationScope = dto.publicationScope ?? definition.publicationScope;
    if (publicationScope === PublicationScope.SECTOR && !user.majorCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công ngành để chia sẻ tiêu chí riêng.');
    }
    if (publicationScope === PublicationScope.DEPARTMENT && !user.facultyCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công khoa để chia sẻ tiêu chí riêng.');
    }
    if (dto.fields && !this.sameInputSchema(fields, definition.attributesSchema)) {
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
    return this.mapCriterionDefinition(definition.toObject());
  }

  async listReusableSources(
    user: AuthUser,
    query: ListReusableSourcesQueryDto,
  ): Promise<ReusableSourceListResponse> {
    this.assertCriteriaManager(user);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filters: Array<Record<string, unknown>> = [
      { deletedAt: null, isSystemTemplate: query.kind === 'SYSTEM' },
    ];
    if (query.kind === 'RULE_SET') {
      filters.push(await this.getRuleSetScopeFilter(user));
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
      return this.paginateReusableSources([], page, limit);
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
      this.getProgramLinkedRuleSetIds(user),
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
        : await this.isRuleSetManageableByUser(user, source, programLinkedRuleSetIds);
      const reusableVersions = source.isSystemTemplate
        ? sourceVersions
            .filter((version) =>
              isSysAdmin ? version.status !== 'ARCHIVED' : version.status === 'PUBLISHED',
            )
            .slice(0, 1)
        : sourceVersions.filter((version) => canManage || version.status === 'PUBLISHED');
      if (reusableVersions.length) {
        reusableSources.push(this.mapReusableSource(source));
      }
    }
    return this.paginateReusableSources(reusableSources, page, limit);
  }

  async listReusableSourceVersions(
    user: AuthUser,
    sourceId: string,
    excludeVersionId?: string,
  ): Promise<ReusableSourceVersionsResponse> {
    this.assertCriteriaManager(user);
    const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const source = await this.requireReusableSource(user, sourceId);
    const canManage = source.isSystemTemplate
      ? isSysAdmin
      : await this.isRuleSetManageableByUser(user, source);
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
      source: this.mapReusableSource(source),
      items: reusableVersions.map((version) => this.mapVersion(version)),
    };
  }

  async listReusableCriteria(
    user: AuthUser,
    versionId: string,
    query: ListReusableCriteriaQueryDto,
  ): Promise<ReusableCriteriaListResponse> {
    await this.requireReusableDiscoveryVersion(user, versionId);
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
        this.mapReusableCriterion(
          criterion,
          countsBySource.get(criterion.rulesSourceCriterionId ?? criterion._id) ?? 0,
        ),
      ),
      pagination: this.pagination(page, limit, total),
    };
  }

  async getReusableCriterion(
    user: AuthUser,
    criterionId: string,
  ): Promise<EvaluationCriterionResponse> {
    this.assertCriteriaManager(user);
    const criterion = await this.criterionModel.findById(criterionId).lean().exec();
    if (!criterion) {
      throw new NotFoundException('KhÃ´ng tÃ¬m tháº¥y tiÃªu chÃ­ nguá»“n.');
    }
    await this.requireReusableDiscoveryVersion(user, criterion.scoringRuleSetVersionId);
    const sourceCriterionId = criterion.rulesSourceCriterionId ?? criterion._id;
    const rules = await this.ruleModel
      .find({ evaluationCriterionId: sourceCriterionId })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return this.mapCriterion(
      criterion,
      rules.map((rule) => this.mapRule(rule)),
    );
  }

  async listRuleSets(
    user: AuthUser,
    query?: ListRuleSetsQueryDto,
  ): Promise<ScoringRuleSetListResponse> {
    this.assertRuleSetViewer(user);
    const lifecycle = query?.lifecycle ?? RuleSetLifecycle.ACTIVE;
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 20;
    const skip = (page - 1) * limit;
    const deletedAtFilter = lifecycle === RuleSetLifecycle.ARCHIVED ? { $ne: null } : null;
    const scopeFilter = await this.getRuleSetScopeFilter(user);
    const filters: Array<Record<string, unknown>> = [
      scopeFilter,
      { deletedAt: deletedAtFilter, isSystemTemplate: { $ne: true } },
    ];
    if (query?.cohort !== undefined) {
      filters.push({ entryCohortCode: `K${query.cohort}` });
    }
    if (query?.templateKind && query.templateKind !== 'ALL') {
      filters.push({ templateKind: query.templateKind });
    }
    if (query?.publicationScope && query.publicationScope !== 'ALL') {
      filters.push({ publicationScope: query.publicationScope });
    }
    if (query?.q?.trim()) {
      const qRegex = new RegExp(query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filters.push({
        $or: [
          { name: qRegex },
          { entryCohortCode: qRegex },
          { description: qRegex },
          { managingDepartment: qRegex },
          { majorName: qRegex },
          { majorCode: qRegex },
          { authorName: qRegex },
        ],
      });
    }
    const filter = { $and: filters };
    const [ruleSets, total] = await Promise.all([
      this.ruleSetModel
        .find(filter)
        .select({
          _id: 1,
          entryCohortCode: 1,
          ownerMajorHeadId: 1,
          name: 1,
          description: 1,
          authorName: 1,
          authorRole: 1,
          publicationScope: 1,
          templateKind: 1,
          managingDepartment: 1,
          majorName: 1,
          majorCode: 1,
          allowedCoordinatorIds: 1,
          isActive: 1,
          deletedAt: 1,
          createdAt: 1,
          updatedAt: 1,
        })
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.ruleSetModel.countDocuments(filter).exec(),
    ]);
    const programLinkedRuleSetIds = await this.getProgramLinkedRuleSetIds(user);
    const ruleSetIds = ruleSets.map((item) => item._id);
    const versions = ruleSetIds.length
      ? await this.versionModel
          .find({ scoringRuleSetId: { $in: ruleSetIds } })
          .select({
            _id: 1,
            scoringRuleSetId: 1,
            versionNumber: 1,
            status: 1,
            isActive: 1,
            scoringPolicy: 1,
            createdAt: 1,
            updatedAt: 1,
            publishedAt: 1,
            archivedAt: 1,
          })
          .sort({ versionNumber: -1 })
          .lean()
          .exec()
      : [];
    const versionsBySet = new Map<string, Array<Record<string, any>>>();
    const ruleSetById = new Map(ruleSets.map((ruleSet) => [ruleSet._id, ruleSet]));
    for (const version of versions) {
      const ruleSet = ruleSetById.get(version.scoringRuleSetId);
      if (!ruleSet) {
        continue;
      }
      if (lifecycle === RuleSetLifecycle.ACTIVE) {
        const canManage = this.canManageRuleSet(user, ruleSet, programLinkedRuleSetIds);
        if (version.status === 'ARCHIVED' || (!canManage && version.status !== 'PUBLISHED')) {
          continue;
        }
      }
      const list = versionsBySet.get(version.scoringRuleSetId) ?? [];
      list.push(version);
      versionsBySet.set(version.scoringRuleSetId, list);
    }
    const usageByVersion = await this.collectVersionUsage(
      [...versionsBySet.values()].flat().map((version) => version._id as string),
    );
    const itemsNested = await Promise.all(
      ruleSets.map(async (ruleSet) => {
        const canManage = await this.isRuleSetManageableByUser(
          user,
          ruleSet,
          programLinkedRuleSetIds,
        );
        const accessScope = this.resolveAccessScope(
          user,
          ruleSet,
          canManage,
          programLinkedRuleSetIds,
        );
        const ruleSetVersions = versionsBySet.get(ruleSet._id) ?? [];
        if (!ruleSetVersions.length) {
          return [
            {
              id: ruleSet._id,
              entryCohortCode: ruleSet.entryCohortCode,
              name: ruleSet.name,
              description: ruleSet.description,
              authorName: ruleSet.authorName ?? '',
              authorRole: ruleSet.authorRole ?? '',
              isActive: ruleSet.isActive !== false,
              publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
              templateKind: ruleSet.templateKind ?? null,
              managingDepartment: ruleSet.managingDepartment,
              majorName: ruleSet.majorName,
              majorCode: ruleSet.majorCode,
              allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
              isManageable: canManage,
              accessScope,
              createdAt: new Date(ruleSet.createdAt).toISOString(),
              updatedAt: new Date(ruleSet.updatedAt).toISOString(),
              archivedAt: ruleSet.deletedAt ? new Date(ruleSet.deletedAt).toISOString() : null,
              latestVersion: null,
            },
          ];
        }

        return ruleSetVersions.map((version) => ({
          id: ruleSet._id,
          entryCohortCode: ruleSet.entryCohortCode,
          name: ruleSet.name,
          description: ruleSet.description,
          authorName: ruleSet.authorName ?? '',
          authorRole: ruleSet.authorRole ?? '',
          isActive: ruleSet.isActive !== false,
          publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
          templateKind: ruleSet.templateKind ?? null,
          managingDepartment: ruleSet.managingDepartment,
          majorName: ruleSet.majorName,
          majorCode: ruleSet.majorCode,
          allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
          isManageable: canManage,
          accessScope,
          createdAt: new Date(ruleSet.createdAt).toISOString(),
          updatedAt: new Date(ruleSet.updatedAt).toISOString(),
          archivedAt: ruleSet.deletedAt ? new Date(ruleSet.deletedAt).toISOString() : null,
          latestVersion: this.mapVersion(version, usageByVersion.get(version._id as string)),
        }));
      }),
    );
    const items = itemsNested.flat();
    const totalCount = Math.max(total, items.length);
    const totalPages = Math.ceil(totalCount / limit);

    return {
      items,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async listSystemTemplates(user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    this.assertRuleSetViewer(user);
    const templates = await this.ruleSetModel
      .find({ deletedAt: null, isActive: true, isSystemTemplate: true })
      .sort({ templateKind: 1, name: 1 })
      .lean()
      .exec();
    if (!templates.length) {
      return [];
    }

    const versions = await this.versionModel
      .find({
        scoringRuleSetId: { $in: templates.map((template) => template._id) },
        status: 'PUBLISHED',
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    const latestBySet = new Map<string, (typeof versions)[number]>();
    for (const version of versions) {
      if (!latestBySet.has(version.scoringRuleSetId)) {
        latestBySet.set(version.scoringRuleSetId, version);
      }
    }
    const latestVersionIds = [...latestBySet.values()].map((version) => version._id);
    const counts = latestVersionIds.length
      ? await this.criterionModel
          .aggregate<{ _id: string; count: number }>([
            { $match: { scoringRuleSetVersionId: { $in: latestVersionIds } } },
            { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
          ])
          .exec()
      : [];
    const countByVersion = new Map(counts.map((item) => [item._id, item.count]));
    const usageByVersion = await this.collectVersionUsage(latestVersionIds);

    return templates.flatMap((template) => {
      const latestVersion = latestBySet.get(template._id);
      if (!latestVersion || !template.templateCode || !template.templateKind) {
        return [];
      }
      return [
        {
          id: template._id,
          entryCohortCode: template.entryCohortCode,
          name: template.name,
          description: template.description,
          authorName: template.authorName ?? '',
          authorRole: template.authorRole ?? '',
          isActive: true,
          publicationScope: template.publicationScope ?? PublicationScope.SCHOOL_WIDE,
          managingDepartment: template.managingDepartment,
          majorName: template.majorName,
          majorCode: template.majorCode,
          createdAt: new Date(template.createdAt).toISOString(),
          updatedAt: new Date(template.updatedAt).toISOString(),
          archivedAt: template.deletedAt ? new Date(template.deletedAt).toISOString() : null,
          latestVersion: this.mapVersion(latestVersion, usageByVersion.get(latestVersion._id)),
          criterionCount: countByVersion.get(latestVersion._id) ?? 0,
          templateCode: template.templateCode,
          templateKind: template.templateKind,
        },
      ];
    });
  }

  async getRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    const ruleSet = await this.requireVisibleRuleSet(user, ruleSetId);
    const programLinkedRuleSetIds = await this.getProgramLinkedRuleSetIds(user);
    const canManage = await this.isRuleSetManageableByUser(user, ruleSet, programLinkedRuleSetIds);
    const accessScope = this.resolveAccessScope(user, ruleSet, canManage, programLinkedRuleSetIds);
    const latestVersion = await this.versionModel
      .findOne({
        scoringRuleSetId: ruleSetId,
        ...(canManage ? { status: { $ne: 'ARCHIVED' } } : { status: 'PUBLISHED' }),
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();

    return {
      id: ruleSet._id,
      entryCohortCode: ruleSet.entryCohortCode,
      name: ruleSet.name,
      description: ruleSet.description,
      authorName: ruleSet.authorName ?? '',
      authorRole: ruleSet.authorRole ?? '',
      isActive: ruleSet.isActive !== false,
      publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT,
      templateKind: ruleSet.templateKind ?? null,
      managingDepartment: ruleSet.managingDepartment,
      majorName: ruleSet.majorName,
      majorCode: ruleSet.majorCode,
      allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
      isManageable: canManage,
      accessScope,
      createdAt: new Date(ruleSet.createdAt).toISOString(),
      updatedAt: new Date(ruleSet.updatedAt).toISOString(),
      archivedAt: ruleSet.deletedAt ? new Date(ruleSet.deletedAt).toISOString() : null,
      latestVersion: latestVersion
        ? this.mapVersion(latestVersion, await this.getVersionUsage(latestVersion._id))
        : null,
    };
  }

  async listSystemTemplatesForManagement(user: AuthUser): Promise<SystemScoringTemplateResponse[]> {
    this.assertSystemAdministrator(user);
    const templates = await this.ruleSetModel
      .find({ deletedAt: null, isSystemTemplate: true })
      .sort({ templateKind: 1, name: 1 })
      .lean()
      .exec();
    if (!templates.length) {
      return [];
    }

    const versions = await this.versionModel
      .find({
        scoringRuleSetId: { $in: templates.map((template) => template._id) },
        status: { $ne: 'ARCHIVED' },
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    const latestBySet = new Map<string, (typeof versions)[number]>();
    for (const version of versions) {
      if (!latestBySet.has(version.scoringRuleSetId)) {
        latestBySet.set(version.scoringRuleSetId, version);
      }
    }
    const latestVersionIds = [...latestBySet.values()].map((version) => version._id);
    const counts = latestVersionIds.length
      ? await this.criterionModel
          .aggregate<{ _id: string; count: number }>([
            { $match: { scoringRuleSetVersionId: { $in: latestVersionIds } } },
            { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
          ])
          .exec()
      : [];
    const countByVersion = new Map(counts.map((item) => [item._id, item.count]));
    const usageByVersion = await this.collectVersionUsage(latestVersionIds);

    return templates.flatMap((template) => {
      const latestVersion = latestBySet.get(template._id);
      if (!latestVersion || !template.templateCode || !template.templateKind) {
        return [];
      }
      return [
        {
          id: template._id,
          entryCohortCode: template.entryCohortCode,
          name: template.name,
          description: template.description,
          authorName: template.authorName ?? '',
          authorRole: template.authorRole ?? '',
          isActive: template.isActive !== false,
          publicationScope: template.publicationScope ?? PublicationScope.SCHOOL_WIDE,
          managingDepartment: template.managingDepartment,
          majorName: template.majorName,
          majorCode: template.majorCode,
          createdAt: new Date(template.createdAt).toISOString(),
          updatedAt: new Date(template.updatedAt).toISOString(),
          archivedAt: template.deletedAt ? new Date(template.deletedAt).toISOString() : null,
          latestVersion: this.mapVersion(latestVersion, usageByVersion.get(latestVersion._id)),
          criterionCount: countByVersion.get(latestVersion._id) ?? 0,
          templateCode: template.templateCode,
          templateKind: template.templateKind,
        },
      ];
    });
  }

  async createSystemTemplate(
    user: AuthUser,
    dto: CreateSystemTemplateDto,
  ): Promise<SystemScoringTemplateResponse> {
    this.assertSystemAdministrator(user);
    const name = dto.name.trim();
    const description = dto.description.trim();
    const authorName = dto.authorName?.trim() || user.name || '';
    const authorRole =
      dto.authorRole?.trim() ||
      (user.roleCodes?.[0] ? (DEFAULT_ROLE_LABELS[user.roleCodes[0]] ?? user.roleCodes[0]) : '');
    const entryCohortCode = null;
    const deletedTemplate = await this.ruleSetModel
      .findOne({
        ownerMajorHeadId: user.id,
        entryCohortCode,
        templateKind: dto.templateKind,
        name,
        isSystemTemplate: true,
        deletedAt: { $ne: null },
      })
      .sort({ deletedAt: -1 })
      .exec();

    if (deletedTemplate) {
      return this.restoreDeletedSystemTemplate(user, deletedTemplate, {
        name,
        description,
        templateKind: dto.templateKind,
        entryCohortCode,
      });
    }

    const ruleSetId = uuidv7();
    const versionId = uuidv7();
    const templateCode = `KSTN_${dto.templateKind}_${uuidv7().slice(-8).toUpperCase()}`;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.create(
          [
            {
              _id: ruleSetId,
              entryCohortCode,
              ownerMajorHeadId: user.id,
              name,
              description,
              authorName,
              authorRole,
              publicationScope: PublicationScope.SCHOOL_WIDE,
              isSystemTemplate: true,
              templateCode,
              templateKind: dto.templateKind,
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
        await this.createAudit(
          user,
          'CREATE',
          'SystemScoringTemplate',
          ruleSetId,
          {
            templateCode,
            templateKind: dto.templateKind,
          },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        const keyPattern = (error as { keyPattern?: Record<string, unknown> }).keyPattern;
        if (keyPattern?.templateCode) {
          throw new ConflictException('Mã mẫu hệ thống vừa tạo bị trùng. Vui lòng thử lại.');
        }
        throw new ConflictException('Tên mẫu hệ thống đã tồn tại cho loại mẫu này.');
      }
      throw error;
    } finally {
      await session.endSession();
    }
    const template = (await this.listSystemTemplatesForManagement(user)).find(
      (item) => item.id === ruleSetId,
    );
    if (!template) {
      throw new ConflictException('Không thể tải lại mẫu hệ thống vừa tạo.');
    }
    return template;
  }

  private async restoreDeletedSystemTemplate(
    user: AuthUser,
    template: ScoringRuleSetDocument,
    input: {
      name: string;
      description: string;
      templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
      entryCohortCode: string | null;
    },
  ): Promise<SystemScoringTemplateResponse> {
    const session = await this.connection.startSession();
    let draftVersionId = '';
    let archivedVersionIds: string[] = [];

    try {
      await session.withTransaction(async () => {
        const versions = await this.versionModel
          .find({ scoringRuleSetId: template._id })
          .sort({ versionNumber: -1 })
          .session(session)
          .lean()
          .exec();
        const now = new Date();
        archivedVersionIds = versions
          .filter((version) => version.status !== 'ARCHIVED')
          .map((version) => version._id);
        const latestVersionNumber = versions[0]?.versionNumber ?? 0;
        const nextVersionNumber = latestVersionNumber
          ? (Math.round(latestVersionNumber * 10) + 1) / 10
          : 1;
        draftVersionId = uuidv7();

        if (archivedVersionIds.length) {
          await this.versionModel.updateMany(
            { _id: { $in: archivedVersionIds } },
            { $set: { archivedAt: now, status: 'ARCHIVED' } },
            { session },
          );
        }
        await this.ruleSetModel.updateOne(
          { _id: template._id, deletedAt: { $ne: null } },
          {
            $set: {
              deletedAt: null,
              isActive: true,
              name: input.name,
              description: input.description,
              entryCohortCode: input.entryCohortCode,
              templateKind: input.templateKind,
            },
          },
          { session },
        );
        await this.versionModel.create(
          [
            {
              _id: draftVersionId,
              scoringRuleSetId: template._id,
              versionNumber: nextVersionNumber,
              status: 'DRAFT',
              scoringPolicy: 'SUBMITTED_ONLY',
            },
          ],
          { session },
        );
        await this.createAudit(
          user,
          'RESTORE',
          'SystemScoringTemplate',
          template._id,
          {
            archivedVersionIds,
            newDraftVersionId: draftVersionId,
            restoredFromDeletedAt: template.deletedAt?.toISOString() ?? null,
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    const restored = (await this.listSystemTemplatesForManagement(user)).find(
      (item) => item.id === template._id,
    );
    if (!restored) {
      throw new ConflictException('Không thể tải lại mẫu hệ thống vừa khôi phục.');
    }
    return restored;
  }

  async listSystemTemplateCriteria(
    user: AuthUser,
    templateId: string,
  ): Promise<EvaluationCriterionResponse[]> {
    this.assertRuleSetViewer(user);
    const template = await this.ruleSetModel
      .findOne({ _id: templateId, deletedAt: null, isActive: true, isSystemTemplate: true })
      .lean()
      .exec();
    if (!template) {
      throw new NotFoundException('Không tìm thấy bộ tiêu chí mẫu của hệ thống.');
    }
    const version = await this.versionModel
      .findOne({ scoringRuleSetId: templateId, status: 'PUBLISHED' })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    if (!version) {
      throw new NotFoundException('Bộ tiêu chí mẫu chưa có phiên bản đã công bố.');
    }
    return this.loadCriteria(version._id);
  }

  async deactivateRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    this.assertCanDeactivateRuleSet(user);
    const ruleSet = await this.requireOwnedRuleSet(user, ruleSetId);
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
        await this.createAudit(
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
        ? await this.listSystemTemplatesForManagement(user)
        : (await this.listRuleSets(user)).items
    ).find((item) => item.id === ruleSetId);
    if (!deactivated) {
      throw new ConflictException('Không thể tải lại bộ tiêu chí vừa dừng.');
    }
    return deactivated;
  }

  async activateRuleSet(user: AuthUser, ruleSetId: string): Promise<ScoringRuleSetResponse> {
    this.assertCanDeactivateRuleSet(user);
    const ruleSet = await this.requireOwnedRuleSet(user, ruleSetId);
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
        await this.createAudit(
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
        ? await this.listSystemTemplatesForManagement(user)
        : (await this.listRuleSets(user)).items
    ).find((item) => item.id === ruleSetId);
    if (!activated) {
      throw new ConflictException('Không thể tải lại bộ tiêu chí vừa kích hoạt.');
    }
    return activated;
  }

  async deleteRuleSet(user: AuthUser, ruleSetId: string): Promise<null> {
    this.assertCriteriaManager(user);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const ruleSet = await this.ruleSetModel.findById(ruleSetId).session(session).exec();
        if (!ruleSet || !(await this.isRuleSetManageableByUser(user, ruleSet))) {
          throw new NotFoundException('Không tìm thấy bộ quy tắc.');
        }

        const versions = await this.versionModel
          .find({ scoringRuleSetId: ruleSet._id })
          .session(session)
          .lean()
          .exec();
        const targetVersionIds = versions.map((v) => v._id);

        const criteria = targetVersionIds.length
          ? await this.criterionModel
              .find({ scoringRuleSetVersionId: { $in: targetVersionIds } })
              .session(session)
              .lean()
              .exec()
          : [];
        const targetCriterionIds = criteria.map((c) => c._id);

        const evaluationCycleCount = targetVersionIds.length
          ? await this.evaluationCycleModel
              .countDocuments({
                $or: [
                  { scoringRuleSetVersionId: { $in: targetVersionIds } },
                  { 'scoringRuleSetVersionHistory.versionId': { $in: targetVersionIds } },
                ],
              })
              .session(session)
          : 0;
        const applicationCount = targetVersionIds.length
          ? await this.applicationModel
              .countDocuments({ scoringRuleSetVersionId: { $in: targetVersionIds } })
              .session(session)
          : 0;
        const externalRuleSourceReferenceCount = targetCriterionIds.length
          ? await this.criterionModel
              .countDocuments({
                rulesSourceCriterionId: { $in: targetCriterionIds },
                scoringRuleSetVersionId: { $nin: targetVersionIds },
              })
              .session(session)
          : 0;

        if (
          evaluationCycleCount > 0 ||
          applicationCount > 0 ||
          externalRuleSourceReferenceCount > 0
        ) {
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_RULE_SET_DELETE_BLOCKED',
            message:
              'Bộ tiêu chí không thể xóa vĩnh viễn do đã được gắn cho chương trình, đợt xét tuyển hoặc có dữ liệu liên kết.',
            blockers: {
              programCycleCount: evaluationCycleCount,
              evaluationCycleCount,
              applicationCount,
              externalRuleSourceReferenceCount,
            },
          });
        }

        if (targetCriterionIds.length) {
          await this.ruleModel.deleteMany(
            { evaluationCriterionId: { $in: targetCriterionIds } },
            { session },
          );
        }
        if (targetVersionIds.length) {
          await this.criterionModel.deleteMany(
            { scoringRuleSetVersionId: { $in: targetVersionIds } },
            { session },
          );
        }
        await this.versionModel.deleteMany({ scoringRuleSetId: ruleSet._id }, { session });
        await this.ruleSetModel.deleteOne({ _id: ruleSet._id }, { session });
        await this.createAudit(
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
    this.assertCriteriaManager(user);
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
        await this.createAudit(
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
      await this.listRuleSets(user, { lifecycle: RuleSetLifecycle.ARCHIVED })
    ).items.find((item) => item.id === ruleSetId);
    if (!archived) {
      throw new ConflictException('Không thể tải lại bộ tiêu chí vừa lưu trữ.');
    }
    return archived;
  }

  async createRuleSet(user: AuthUser, dto: CreateRuleSetDto): Promise<ScoringRuleSetResponse> {
    this.assertCriteriaManager(user);
    if (dto.systemCriteriaProfileId) {
      throw new BadRequestException(
        'System criteria profiles have been removed. Reuse criteria from a scoring rule set instead.',
      );
    }
    const publication = await this.resolvePublicationMetadata(user, dto);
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
      await this.requireReusableSourceVersion(user, criterion.scoringRuleSetVersionId);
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
      ? this.resolveSystemCriteria(systemProfile, systemCriterionCodes)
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
          await this.createCriterionSnapshot(sourceCriterion, versionId, session);
        }
        for (const systemItem of systemItems) {
          await this.criterionModel.create(
            [
              {
                _id: uuidv7(),
                scoringRuleSetVersionId: versionId,
                code: systemItem.code,
                name: systemItem.name,
                description: this.systemCriterionDescription(systemItem),
                maxScore: Types.Decimal128.fromString('0'),
                weight: Types.Decimal128.fromString('1'),
              },
            ],
            { session },
          );
        }
        await this.createAudit(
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
    return (await this.listRuleSets(user)).items.find((item) => item.id === ruleSetId)!;
  }

  async updateRuleSet(
    user: AuthUser,
    ruleSetId: string,
    dto: UpdateRuleSetDto,
  ): Promise<ScoringRuleSetResponse> {
    this.assertCriteriaManager(user);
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
      return this.getRuleSet(user, ruleSetId);
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.updateOne({ _id: ruleSetId }, { $set: updateFields }, { session });
        await this.createAudit(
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

    return this.getRuleSet(user, ruleSetId);
  }

  async getRuleSetFormTemplate(
    user: AuthUser,
    ruleSetId: string,
  ): Promise<RuleSetFormTemplateResponse> {
    const ruleSet = await this.requireVisibleRuleSet(user, ruleSetId);
    return {
      applicationFormTemplate:
        (ruleSet.applicationFormTemplate as Record<string, unknown> | null) ?? null,
    };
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
        await this.createAudit(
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

    return { applicationFormTemplate: template };
  }

  async listVersions(user: AuthUser, ruleSetId: string): Promise<RuleSetVersionResponse[]> {
    const ruleSet = await this.requireVisibleRuleSet(user, ruleSetId);
    const canManage = await this.isRuleSetManageableByUser(user, ruleSet);
    const versions = await this.versionModel
      .find({
        scoringRuleSetId: ruleSetId,
        ...(!canManage ? { status: 'PUBLISHED' } : {}),
      })
      .sort({ versionNumber: -1 })
      .lean()
      .exec();
    const usageByVersion = await this.collectVersionUsage(versions.map((version) => version._id));
    return versions.map((version) => this.mapVersion(version, usageByVersion.get(version._id)));
  }

  async cloneVersion(
    user: AuthUser,
    ruleSetId: string,
    sourceVersionId?: string,
  ): Promise<RuleSetVersionResponse> {
    await this.requireOwnedRuleSet(user, ruleSetId);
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
          await this.createCriterionSnapshot(criterion, newVersionId, session);
        }
        await this.createAudit(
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
    return this.mapVersion(version);
  }

  async deactivateVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    const version = await this.requireVersionLifecycleScope(user, versionId);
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
        await this.createAudit(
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
    return this.mapVersion({ ...version.toObject(), isActive: false });
  }

  async activateVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    const version = await this.requireVersionLifecycleScope(user, versionId);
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
        await this.createAudit(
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
    return this.mapVersion({ ...version.toObject(), isActive: true });
  }

  async listCriteria(user: AuthUser, versionId: string): Promise<EvaluationCriterionResponse[]> {
    const version = await this.versionModel.findById(versionId).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    const ruleSet = await this.requireVisibleRuleSet(user, version.scoringRuleSetId);
    const canManage = await this.isRuleSetManageableByUser(user, ruleSet);
    if (!canManage && version.status !== 'PUBLISHED') {
      throw new NotFoundException('Không tìm thấy phiên bản trong phạm vi của bạn.');
    }
    return this.loadCriteria(versionId);
  }

  async archiveVersion(user: AuthUser, versionId: string): Promise<RuleSetVersionResponse> {
    this.assertVersionArchiveManager(user);
    await this.requireVersionLifecycleScope(user, versionId);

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
        await this.createAudit(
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
    return this.mapVersion(archivedVersion!);
  }

  async deleteVersion(user: AuthUser, versionId: string): Promise<null> {
    await this.requireVersionLifecycleScope(user, versionId);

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

        const usage = await this.getVersionUsage(versionId, session);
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
        await this.createAudit(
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
          await this.createAudit(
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

  private async loadCriteria(versionId: string): Promise<EvaluationCriterionResponse[]> {
    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: versionId })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    return criteria.map((criterion) => this.mapCriterion(criterion, []));
  }

  async createCriterion(
    user: AuthUser,
    versionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const version = await this.requireEditableVersion(user, versionId);
    if (!dto.inputDefinition || !dto.scoring) {
      throw new BadRequestException('Tiêu chí cần có form và cấu hình chấm điểm.');
    }
    this.validator.validateCriterion(dto);
    const criterionId = uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const input = await this.resolveLocalCriterionInput(user, dto, session);
        await this.criterionModel.create(
          [
            {
              _id: criterionId,
              scoringRuleSetVersionId: versionId,
              code: criterionId,
              name: dto.name.trim(),
              description: dto.description.trim(),
              maxScore: Types.Decimal128.fromString(String(dto.maxScore)),
              weight: Types.Decimal128.fromString(String(dto.weight ?? 1)),
              isMandatory: dto.isMandatory ?? false,
              allowMultipleEvidence:
                dto.allowMultipleEvidence ?? dto.inputDefinition?.allowMultipleEvidence ?? false,
              achievementTypeId: input.achievementTypeId,
              inputSchema: input.schema,
              scoring: dto.scoring,
              formLayout: dto.formLayout ?? null,
              templateCode: dto.templateCode?.trim().toUpperCase() ?? null,
            },
          ],
          { ordered: true, session },
        );
        await this.touchVersion(version._id, session);
        await this.createAudit(
          user,
          'CREATE',
          'EvaluationCriterion',
          criterionId,
          {
            achievementTypeId: input.achievementTypeId,
            isMandatory: dto.isMandatory ?? false,
          },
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
    return (await this.listCriteria(user, versionId)).find((item) => item.id === criterionId)!;
  }

  async copyCriteria(
    user: AuthUser,
    targetVersionId: string,
    criterionIds: string[],
  ): Promise<EvaluationCriterionResponse[]> {
    await this.requireEditableVersion(user, targetVersionId);
    const sourceCriteria = await this.criterionModel
      .find({ _id: { $in: criterionIds } })
      .lean()
      .exec();
    if (sourceCriteria.length !== criterionIds.length) {
      throw new NotFoundException('Một hoặc nhiều tiêu chí nguồn không còn tồn tại.');
    }
    for (const criterion of sourceCriteria) {
      await this.requireReusableSourceVersion(user, criterion.scoringRuleSetVersionId);
    }

    const existingCodes = await this.criterionModel
      .find({
        scoringRuleSetVersionId: targetVersionId,
        code: { $in: sourceCriteria.map((criterion) => criterion.code) },
      })
      .distinct('code')
      .exec();
    if (existingCodes.length) {
      throw new ConflictException(
        `Mã tiêu chí đã tồn tại trong phiên bản đích: ${existingCodes.join(', ')}.`,
      );
    }
    const sourceTypeCodes = sourceCriteria
      .map((criterion) => criterion.criterionTypeCode)
      .filter((code): code is string => Boolean(code));
    if (new Set(sourceTypeCodes).size !== sourceTypeCodes.length) {
      throw new ConflictException('Danh sách sao chép có loại tiêu chí bị trùng.');
    }
    const existingTypeCodes = sourceTypeCodes.length
      ? await this.criterionModel
          .find({
            scoringRuleSetVersionId: targetVersionId,
            criterionTypeCode: { $in: sourceTypeCodes },
          })
          .distinct('criterionTypeCode')
          .exec()
      : [];
    if (existingTypeCodes.length) {
      throw new ConflictException(
        `Loại tiêu chí đã tồn tại trong phiên bản đích: ${existingTypeCodes.join(', ')}.`,
      );
    }

    const copiedCriterionIds: string[] = [];
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        for (const sourceCriterion of sourceCriteria) {
          const copiedCriterionId = await this.createCriterionSnapshot(
            sourceCriterion,
            targetVersionId,
            session,
          );
          copiedCriterionIds.push(copiedCriterionId);
        }
        await this.touchVersion(targetVersionId, session);
        await this.createAudit(
          user,
          'COPY',
          'ScoringRuleSetVersion',
          targetVersionId,
          { sourceCriterionIds: criterionIds, copiedCriterionIds },
          session,
        );
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        throw new ConflictException('Một hoặc nhiều mã tiêu chí đã tồn tại trong phiên bản đích.');
      }
      throw error;
    } finally {
      await session.endSession();
    }

    const targetCriteria = await this.listCriteria(user, targetVersionId);
    return targetCriteria.filter((criterion) => copiedCriterionIds.includes(criterion.id));
  }

  async updateCriterion(
    user: AuthUser,
    criterionId: string,
    dto: CriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const criterion = await this.requireOwnedCriterion(user, criterionId);
    await this.requireEditableVersion(user, criterion.scoringRuleSetVersionId);
    if (!dto.inputDefinition || !dto.scoring) {
      throw new BadRequestException('Tiêu chí cần có form và cấu hình chấm điểm.');
    }
    this.validator.validateCriterion(dto);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const input = await this.resolveLocalCriterionInput(
          user,
          dto,
          session,
          criterion.achievementTypeId,
          criterion.inputSchema,
        );

        await this.criterionModel.updateOne(
          { _id: criterionId },
          {
            $set: {
              code: criterion.code,
              name: dto.name.trim(),
              description: dto.description.trim(),
              maxScore: Types.Decimal128.fromString(String(dto.maxScore)),
              weight: Types.Decimal128.fromString(String(dto.weight ?? 1)),
              isMandatory: dto.isMandatory ?? criterion.isMandatory,
              allowMultipleEvidence:
                dto.allowMultipleEvidence ??
                dto.inputDefinition?.allowMultipleEvidence ??
                criterion.allowMultipleEvidence ??
                false,
              achievementTypeId: input.achievementTypeId,
              inputSchema: input.schema,
              scoring: dto.scoring,
              formLayout:
                dto.formLayout !== undefined ? dto.formLayout : (criterion.formLayout ?? null),
              templateCode: dto.templateCode?.trim().toUpperCase() ?? null,
            },
          },
          { session },
        );
        await this.touchVersion(criterion.scoringRuleSetVersionId, session);
        await this.createAudit(
          user,
          'UPDATE',
          'EvaluationCriterion',
          criterionId,
          {
            isMandatory: dto.isMandatory ?? criterion.isMandatory,
          },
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
    return (await this.listCriteria(user, criterion.scoringRuleSetVersionId)).find(
      (item) => item.id === criterionId,
    )!;
  }

  async patchCriterion(
    user: AuthUser,
    criterionId: string,
    dto: PatchCriterionDto,
  ): Promise<EvaluationCriterionResponse> {
    const criterion = await this.requireOwnedCriterion(user, criterionId);
    await this.requireEditableVersion(user, criterion.scoringRuleSetVersionId);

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
          input = await this.resolveLocalCriterionInput(
            user,
            mergedDtoForInput,
            session,
            criterion.achievementTypeId,
            criterion.inputSchema,
          );
        }

        const updateFields: Record<string, unknown> = {};
        if (dto.name !== undefined) {
          updateFields.name = dto.name.trim();
        }
        if (dto.description !== undefined) {
          updateFields.description = dto.description.trim();
        }
        if (dto.maxScore !== undefined) {
          updateFields.maxScore = Types.Decimal128.fromString(String(dto.maxScore));
        }
        if (dto.weight !== undefined) {
          updateFields.weight = Types.Decimal128.fromString(String(dto.weight));
        }
        if (dto.isMandatory !== undefined) {
          updateFields.isMandatory = dto.isMandatory;
        }
        if (dto.allowMultipleEvidence !== undefined) {
          updateFields.allowMultipleEvidence = dto.allowMultipleEvidence;
        } else if (dto.inputDefinition?.allowMultipleEvidence !== undefined) {
          updateFields.allowMultipleEvidence = dto.inputDefinition.allowMultipleEvidence;
        }
        if (dto.templateCode !== undefined) {
          updateFields.templateCode = dto.templateCode?.trim().toUpperCase() ?? null;
        }
        if (dto.formLayout !== undefined) {
          updateFields.formLayout = dto.formLayout;
        }
        if (dto.scoring !== undefined) {
          updateFields.scoring = dto.scoring;
        }
        if (dto.inputDefinition !== undefined) {
          updateFields.achievementTypeId = input.achievementTypeId;
          updateFields.inputSchema = input.schema;
        }

        if (Object.keys(updateFields).length > 0) {
          await this.criterionModel.updateOne(
            { _id: criterionId },
            { $set: updateFields },
            { session },
          );
          await this.touchVersion(criterion.scoringRuleSetVersionId, session);
          await this.createAudit(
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
    return (await this.listCriteria(user, criterion.scoringRuleSetVersionId)).find(
      (item) => item.id === criterionId,
    )!;
  }

  async deleteCriterion(user: AuthUser, criterionId: string): Promise<null> {
    const criterion = await this.requireOwnedCriterion(user, criterionId);
    const version = await this.requireEditableVersion(user, criterion.scoringRuleSetVersionId);
    if (version.status === 'PUBLISHED') {
      const remainingCriterion = await this.criterionModel
        .exists({ _id: { $ne: criterionId }, scoringRuleSetVersionId: version._id })
        .exec();
      if (!remainingCriterion) {
        throw new ConflictException(
          'Phiên bản đã công bố cần ít nhất một tiêu chí. Hãy xóa cả phiên bản nếu không còn dùng đến.',
        );
      }
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.deleteCriteriaWithOwnershipTransfer([criterionId], session);
        await this.touchVersion(criterion.scoringRuleSetVersionId, session);
        await this.createAudit(user, 'DELETE', 'EvaluationCriterion', criterionId, {}, session);
      });
    } finally {
      await session.endSession();
    }
    return null;
  }

  async publishVersion(
    user: AuthUser,
    versionId: string,
    expectedUpdatedAt: string,
  ): Promise<RuleSetVersionResponse> {
    const version = await this.requireDraftVersion(user, versionId);
    const ruleSet = await this.requireOwnedRuleSet(user, version.scoringRuleSetId);
    this.assertRuleSetIsActive(ruleSet);
    const criteria = await this.listCriteria(user, versionId);
    if (criteria.length === 0) {
      throw new ConflictException('Cần ít nhất một tiêu chí trước khi công bố.');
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
        this.validateRulesForDefinition(criterionDto, definition);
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
        await this.createAudit(user, 'PUBLISH', 'ScoringRuleSetVersion', versionId, {}, session);
      });
    } finally {
      await session.endSession();
    }
    const published = await this.versionModel.findById(versionId).lean().exec();
    return this.mapVersion(published!);
  }

  async delegateCoordinators(
    user: AuthUser,
    ruleSetId: string,
    dto: DelegateCoordinatorsDto,
  ): Promise<ScoringRuleSetResponse> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');
    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành hoặc Quản trị hệ thống được phân quyền tiêu chí.',
      );
    }

    const ruleSet = await this.requireOwnedRuleSet(user, ruleSetId);

    if (isMajorHead && dto.coordinatorIds.length > 0) {
      const coordinators = await this.authUserModel
        .find({
          _id: { $in: dto.coordinatorIds },
          role: 'KSTN_PROGRAM_COORDINATOR',
          $or: [
            { majorCodes: { $in: user.majorCodes } },
            { facultyCodes: { $in: user.facultyCodes } },
          ],
        })
        .exec();
      if (coordinators.length !== dto.coordinatorIds.length) {
        throw new BadRequestException(
          'Một hoặc nhiều Người phụ trách không thuộc ngành/khoa của bạn.',
        );
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.ruleSetModel.updateOne(
          { _id: ruleSetId },
          { $set: { allowedCoordinatorIds: dto.coordinatorIds } },
          { session },
        );
        await this.createAudit(
          user,
          'DELEGATE_COORDINATORS',
          'ScoringRuleSet',
          ruleSetId,
          { allowedCoordinatorIds: dto.coordinatorIds },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    return this.getRuleSet(user, ruleSetId);
  }

  async getRuleSetCoordinators(
    user: AuthUser,
    ruleSetId: string,
  ): Promise<Array<{ email: string; id: string; majorCodes: string[]; name: string }>> {
    const ruleSet = await this.requireVisibleRuleSet(user, ruleSetId);
    if (!ruleSet.allowedCoordinatorIds || ruleSet.allowedCoordinatorIds.length === 0) {
      return [];
    }
    const coordinators = await this.authUserModel
      .find({ _id: { $in: ruleSet.allowedCoordinatorIds } })
      .select({ institutionalCode: 1, institutionalEmail: 1, majorCodes: 1, name: 1 })
      .lean()
      .exec();

    return coordinators.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      email: c.institutionalEmail,
      code: c.institutionalCode,
      majorCodes: c.majorCodes ?? [],
    }));
  }

  private assertCriteriaManager(user: AuthUser): void {
    const canManage = user.roleCodes.some((roleCode) =>
      ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
    );
    if (!canManage) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành, Người phụ trách KSTN hoặc Quản trị hệ thống được cấu hình tiêu chí đánh giá.',
      );
    }
  }

  private assertVersionLifecycleManager(user: AuthUser): void {
    const canManage = user.roleCodes.some((roleCode) =>
      ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
    );
    if (!canManage) {
      throw new ForbiddenException('Bạn không có quyền quản lý vòng đời phiên bản tiêu chí.');
    }
  }

  private assertVersionArchiveManager(user: AuthUser): void {
    const canManage =
      !user.roleCodes.includes('SYSTEM_ADMINISTRATOR') &&
      user.roleCodes.some((roleCode) =>
        ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'].includes(roleCode),
      );
    if (!canManage) {
      throw new ForbiddenException('Bạn không có quyền lưu trữ hoặc xóa phiên bản tiêu chí.');
    }
  }

  private async requireVersionLifecycleScope(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    this.assertVersionLifecycleManager(user);
    const version = await this.versionModel.findById(versionId).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    const ruleSet = await this.ruleSetModel
      .findOne({ _id: version.scoringRuleSetId, deletedAt: null })
      .exec();
    if (!ruleSet || !(await this.isRuleSetManageableByUser(user, ruleSet))) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    return version;
  }

  private async requireVisibleRuleSet(user: AuthUser, id: string): Promise<ScoringRuleSetDocument> {
    this.assertRuleSetViewer(user);
    const scopeFilter = await this.getRuleSetScopeFilter(user);
    const ruleSet = await this.ruleSetModel
      .findOne({
        _id: id,
        ...scopeFilter,
        deletedAt: null,
      })
      .exec();
    if (!ruleSet) {
      throw new NotFoundException('Không tìm thấy bộ quy tắc trong phạm vi của bạn.');
    }
    return ruleSet;
  }

  private async getProgramLinkedRuleSetIds(user: AuthUser): Promise<Set<string>> {
    let programIds = user.programIds ?? [];
    if (user.majorCodes?.length) {
      const progs = await this.programModel
        .find({ majorCode: { $in: user.majorCodes } })
        .select({ _id: 1 })
        .lean()
        .exec();
      programIds = [...new Set([...programIds, ...progs.map((p) => p._id.toString())])];
    }
    if (!programIds.length) {
      return new Set();
    }
    const cycles = await this.evaluationCycleModel
      .find({ programId: { $in: programIds } })
      .select({ scoringRuleSetVersionId: 1 })
      .lean()
      .exec();
    const versionIds = [
      ...new Set(cycles.map((cycle) => cycle.scoringRuleSetVersionId).filter(Boolean)),
    ];
    if (!versionIds.length) {
      return new Set();
    }
    const versions = await this.versionModel
      .find({ _id: { $in: versionIds } })
      .select({ scoringRuleSetId: 1 })
      .lean()
      .exec();
    return new Set(versions.map((v) => v.scoringRuleSetId));
  }

  private canManageRuleSet(
    user: AuthUser,
    ruleSet: Pick<
      ScoringRuleSetDocument,
      '_id' | 'ownerMajorHeadId' | 'entryCohortCode' | 'majorCode' | 'allowedCoordinatorIds'
    >,
    programLinkedRuleSetIds?: Set<string>,
  ): boolean {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    if (user.roleCodes.includes('MAJOR_HEAD')) {
      if (ruleSet.ownerMajorHeadId === user.id) {
        return true;
      }
      if (ruleSet.majorCode && user.majorCodes.includes(ruleSet.majorCode)) {
        return true;
      }
      return false;
    }
    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      if (ruleSet.ownerMajorHeadId === user.id) {
        return true;
      }
      if (ruleSet.allowedCoordinatorIds && ruleSet.allowedCoordinatorIds.includes(user.id)) {
        return true;
      }
      if (programLinkedRuleSetIds?.has(ruleSet._id)) {
        return true;
      }
      if (ruleSet.majorCode && user.majorCodes?.includes(ruleSet.majorCode)) {
        return true;
      }
      return false;
    }
    return false;
  }

  private async isRuleSetManageableByUser(
    user: AuthUser,
    ruleSet: Pick<
      ScoringRuleSetDocument,
      '_id' | 'ownerMajorHeadId' | 'entryCohortCode' | 'majorCode' | 'allowedCoordinatorIds'
    >,
    programLinkedRuleSetIds?: Set<string>,
  ): Promise<boolean> {
    const directCheck = this.canManageRuleSet(user, ruleSet, programLinkedRuleSetIds);
    if (directCheck) {
      return true;
    }

    if (user.roleCodes.includes('MAJOR_HEAD')) {
      const owner = await this.authUserModel.findById(ruleSet.ownerMajorHeadId).exec();
      if (
        owner &&
        owner.role === 'KSTN_PROGRAM_COORDINATOR' &&
        (owner.majorCodes?.some((code) => user.majorCodes.includes(code)) ||
          owner.facultyCodes?.some((code) => user.facultyCodes.includes(code)))
      ) {
        return true;
      }
    }

    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') && !programLinkedRuleSetIds) {
      const linkedIds = await this.getProgramLinkedRuleSetIds(user);
      if (linkedIds.has(ruleSet._id)) {
        return true;
      }
    }

    return false;
  }

  private resolveAccessScope(
    user: AuthUser,
    ruleSet: Pick<
      ScoringRuleSetDocument,
      '_id' | 'ownerMajorHeadId' | 'entryCohortCode' | 'majorCode' | 'allowedCoordinatorIds'
    >,
    canManage: boolean,
    programLinkedRuleSetIds?: Set<string>,
  ): 'OWN' | 'DELEGATED' | 'PROGRAM_ASSIGNED' | 'MAJOR_WIDE' | 'SYSTEM' | 'VIEW_ONLY' {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return 'SYSTEM';
    }
    if (ruleSet.ownerMajorHeadId === user.id) {
      return 'OWN';
    }
    if (user.roleCodes.includes('MAJOR_HEAD')) {
      if (ruleSet.majorCode && user.majorCodes.includes(ruleSet.majorCode)) {
        return 'MAJOR_WIDE';
      }
      return canManage ? 'MAJOR_WIDE' : 'VIEW_ONLY';
    }
    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      if (ruleSet.allowedCoordinatorIds && ruleSet.allowedCoordinatorIds.includes(user.id)) {
        return 'DELEGATED';
      }
      if (programLinkedRuleSetIds?.has(ruleSet._id)) {
        return 'PROGRAM_ASSIGNED';
      }
      if (ruleSet.majorCode && user.majorCodes?.includes(ruleSet.majorCode)) {
        return 'MAJOR_WIDE';
      }
      return 'VIEW_ONLY';
    }
    return 'VIEW_ONLY';
  }

  private async requireOwnedRuleSet(user: AuthUser, id: string): Promise<ScoringRuleSetDocument> {
    this.assertCriteriaManager(user);
    const ruleSet = await this.ruleSetModel.findOne({ _id: id, deletedAt: null }).exec();
    if (!ruleSet) {
      throw new NotFoundException('Không tìm thấy bộ quy tắc.');
    }
    const canManage = await this.isRuleSetManageableByUser(user, ruleSet);
    if (!canManage) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bộ tiêu chí này.');
    }
    return ruleSet;
  }

  private async requireOwnedVersion(
    user: AuthUser,
    id: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    this.assertCriteriaManager(user);
    const version = await this.versionModel.findById(id).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản.');
    }
    await this.requireOwnedRuleSet(user, version.scoringRuleSetId);
    return version;
  }

  private async requireEditableVersion(
    user: AuthUser,
    id: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireOwnedVersion(user, id);
    if (version.isActive === false) {
      throw new ConflictException(
        'Phiên bản đã dừng hoạt động. Hãy tạo phiên bản mới để chỉnh sửa.',
      );
    }
    if (version.status === 'DRAFT') {
      return version;
    }
    if (version.status === 'ARCHIVED') {
      throw new ConflictException('Phiên bản đã lưu trữ không thể chỉnh sửa.');
    }
    const usage = await this.getVersionUsage(id);
    if (usage.isInUse) {
      throw new ConflictException({
        statusCode: 409,
        code: 'SCORING_RULE_SET_VERSION_EDIT_BLOCKED',
        message:
          'Bộ tiêu chí đã được gắn cho chương trình hoặc đợt xét tuyển nên là bất biến. Hãy nhân bản phiên bản mới.',
        blockers: usage,
      });
    }
    return version;
  }

  private async requireDraftVersion(
    user: AuthUser,
    id: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireOwnedVersion(user, id);
    if (version.status !== 'DRAFT') {
      throw new ConflictException('Chỉ có thể công bố phiên bản nháp.');
    }
    return version;
  }

  private assertRuleSetIsActive(ruleSet: Pick<ScoringRuleSetDocument, 'isActive'>): void {
    if (ruleSet.isActive === false) {
      throw new ConflictException('Bộ tiêu chí đã ngừng hoạt động và không thể chỉnh sửa.');
    }
  }

  private async requireActiveOwnedVersion(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireOwnedVersion(user, versionId);
    const ruleSet = await this.requireOwnedRuleSet(user, version.scoringRuleSetId);
    this.assertRuleSetIsActive(ruleSet);
    return version;
  }

  private async requireReusableSourceVersion(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    this.assertCriteriaManager(user);
    const version = await this.versionModel.findById(versionId).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản tiêu chí nguồn.');
    }
    const ruleSet = await this.ruleSetModel
      .findOne({ _id: version.scoringRuleSetId, deletedAt: null })
      .exec();
    if (!ruleSet || version.status === 'ARCHIVED') {
      throw new NotFoundException('Bộ tiêu chí nguồn không còn khả dụng.');
    }
    if (ruleSet.isSystemTemplate) {
      if (version.status !== 'PUBLISHED' && !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
        throw new ConflictException('Chỉ có thể dùng phiên bản mẫu hệ thống đã công bố.');
      }
      return version;
    }
    const visibleRuleSet = await this.requireVisibleRuleSet(user, ruleSet._id);
    if (!this.canManageRuleSet(user, visibleRuleSet) && version.status !== 'PUBLISHED') {
      throw new NotFoundException('Không tìm thấy phiên bản tiêu chí nguồn trong phạm vi của bạn.');
    }
    return version;
  }

  private async requireReusableDiscoveryVersion(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireReusableSourceVersion(user, versionId);
    const source = await this.requireReusableSource(user, version.scoringRuleSetId);
    if (source.isSystemTemplate) {
      const latestVersion = await this.versionModel
        .findOne({
          scoringRuleSetId: source._id,
          status: user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
            ? { $ne: 'ARCHIVED' }
            : 'PUBLISHED',
        })
        .sort({ versionNumber: -1 })
        .exec();
      if (!latestVersion || latestVersion._id !== versionId) {
        throw new NotFoundException('Phiên bản mẫu hệ thống không còn khả dụng.');
      }
    }
    return version;
  }

  private async requireReusableSource(
    user: AuthUser,
    sourceId: string,
  ): Promise<ScoringRuleSetDocument> {
    const source = await this.ruleSetModel.findOne({ _id: sourceId, deletedAt: null }).exec();
    if (!source) {
      throw new NotFoundException('Không tìm thấy bộ tiêu chí nguồn.');
    }
    if (!source.isSystemTemplate) {
      const visibleSource = await this.requireVisibleRuleSet(user, sourceId);
      if (visibleSource.isSystemTemplate) {
        throw new NotFoundException('Không tìm thấy bộ tiêu chí nguồn.');
      }
      return visibleSource;
    }
    return source;
  }

  private async requireOwnedCriterion(
    user: AuthUser,
    id: string,
  ): Promise<EvaluationCriterionDocument> {
    const criterion = await this.criterionModel.findById(id).exec();
    if (!criterion) {
      throw new NotFoundException('Không tìm thấy tiêu chí.');
    }
    await this.requireOwnedVersion(user, criterion.scoringRuleSetVersionId);
    return criterion;
  }

  private criterionDefinitionScopeFilter(user: AuthUser): Record<string, unknown> {
    return {
      $or: [
        { createdByUserId: user.id },
        { publicationScope: PublicationScope.SCHOOL_WIDE },
        { publicationScope: PublicationScope.SECTOR, majorCode: { $in: user.majorCodes } },
        { publicationScope: PublicationScope.DEPARTMENT, facultyCode: { $in: user.facultyCodes } },
      ],
    };
  }

  private async resolveCriterionInput(
    user: AuthUser,
    dto: CriterionDto,
    definition: CriterionTypeDefinition | undefined,
    session: ClientSession,
    currentAchievementTypeId: string | null = null,
    currentSchema: AchievementAttributeField[] = [],
  ): Promise<{ achievementTypeId: string | null; schema: AchievementAttributeField[] }> {
    const input = dto.inputDefinition;
    if (!input) {
      if (!definition) {
        if (!currentAchievementTypeId || !currentSchema.length) {
          throw new BadRequestException('Tiêu chí riêng cần có biểu mẫu dữ liệu đầu vào.');
        }
        return { achievementTypeId: currentAchievementTypeId, schema: currentSchema };
      }
      const typeCode = SYSTEM_ACHIEVEMENT_TYPE_CODES[definition.code];
      const type = typeCode
        ? await this.achievementTypes().findOne({ code: typeCode }).session(session).lean().exec()
        : null;
      if (!type) {
        throw new ConflictException(`Chưa có biểu mẫu hệ thống cho tiêu chí ${definition.label}.`);
      }
      return {
        achievementTypeId: type._id,
        schema: this.systemInputSchema(definition.code, type.attributesSchema ?? []),
      };
    }

    const schema = this.normalizeInputSchema(input.fields);
    if (input.achievementTypeId) {
      const source = await this.achievementTypes()
        .findOne({
          _id: input.achievementTypeId,
          isCriterionDefinition: true,
          ...this.criterionDefinitionScopeFilter(user),
        })
        .session(session)
        .lean()
        .exec();
      if (!source) {
        throw new NotFoundException('Không tìm thấy định nghĩa tiêu chí trong phạm vi của bạn.');
      }
      if (this.sameInputSchema(schema, source.attributesSchema ?? [])) {
        return { achievementTypeId: source._id, schema };
      }
      return this.createCriterionInputType(user, dto, schema, session, false, null);
    }

    const publicationScope = input.publicationScope ?? PublicationScope.SECTOR;
    if (!definition && publicationScope === PublicationScope.SECTOR && !user.majorCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công ngành để tạo tiêu chí riêng.');
    }
    if (!definition && publicationScope === PublicationScope.DEPARTMENT && !user.facultyCodes[0]) {
      throw new ForbiddenException('Bạn chưa được phân công khoa để chia sẻ tiêu chí riêng.');
    }
    return this.createCriterionInputType(user, dto, schema, session, !definition, publicationScope);
  }

  private async createCriterionInputType(
    user: AuthUser,
    dto: CriterionDto,
    schema: AchievementAttributeField[],
    session: ClientSession,
    isCriterionDefinition: boolean,
    publicationScope: PublicationScope | null,
  ): Promise<{ achievementTypeId: string; schema: AchievementAttributeField[] }> {
    const achievementTypeId = uuidv7();
    await this.achievementTypes().create(
      [
        {
          _id: achievementTypeId,
          code: `CUSTOM_${achievementTypeId.replace(/-/g, '')}`,
          name: dto.name?.trim() || 'Tiêu chí riêng',
          description: dto.description.trim(),
          attributesSchema: schema,
          schemas: [{ version: 1, fields: schema }],
          currentSchemaVersion: 1,
          isCriterionDefinition,
          publicationScope,
          majorCode:
            isCriterionDefinition && publicationScope === PublicationScope.SECTOR
              ? user.majorCodes[0]
              : null,
          facultyCode:
            isCriterionDefinition && publicationScope === PublicationScope.DEPARTMENT
              ? user.facultyCodes[0]
              : null,
          createdByUserId: user.id,
        },
      ],
      { ordered: true, session },
    );
    return { achievementTypeId, schema };
  }

  private sameInputSchema(
    left: AchievementAttributeField[],
    right: AchievementAttributeField[],
  ): boolean {
    return JSON.stringify(left) === JSON.stringify(this.normalizeInputSchema(right));
  }

  private async resolveLocalCriterionInput(
    user: AuthUser,
    dto: CriterionDto,
    session: ClientSession,
    currentAchievementTypeId: string | null = null,
    currentSchema: AchievementAttributeField[] = [],
  ): Promise<{ achievementTypeId: string; schema: AchievementAttributeField[] }> {
    const schema = this.normalizeInputSchema(dto.inputDefinition!.fields);
    if (currentAchievementTypeId && this.sameInputSchema(schema, currentSchema)) {
      return { achievementTypeId: currentAchievementTypeId, schema };
    }
    const achievementTypeId = uuidv7();
    await this.achievementTypes().create(
      [
        {
          _id: achievementTypeId,
          code: `CUSTOM_${achievementTypeId.replace(/-/g, '')}`,
          name: dto.name.trim(),
          description: dto.description.trim(),
          attributesSchema: schema,
          schemas: [{ version: 1, fields: schema }],
          currentSchemaVersion: 1,
          isCriterionLocal: true,
        },
      ],
      { ordered: true, session },
    );
    return { achievementTypeId, schema };
  }

  private normalizeInputSchema(
    fields: CriterionInputDefinitionDto['fields'],
  ): AchievementAttributeField[] {
    if (!fields.length) {
      throw new BadRequestException('Vui lòng định nghĩa ít nhất một thông tin sinh viên cần nộp.');
    }
    const keys = new Set<string>();
    return fields.map((field) => {
      const key = field.key.trim().toUpperCase();
      if (!key || keys.has(key)) {
        throw new BadRequestException('Mã thông tin trong biểu mẫu bị trống hoặc trùng lặp.');
      }
      keys.add(key);
      if (field.type === 'select' && !field.options?.filter(Boolean).length) {
        throw new BadRequestException(`"${field.label}" cần có ít nhất một lựa chọn.`);
      }
      return {
        key,
        label: field.label.trim(),
        mapsTo: (field.mapsTo?.trim() || key).toUpperCase(),
        type: field.type,
        ...(field.required ? { required: true } : {}),
        ...(field.options?.length ? { options: field.options.filter(Boolean) } : {}),
        ...(field.placeholder?.trim() ? { placeholder: field.placeholder.trim() } : {}),
        ...(field.validation
          ? { validation: this.sanitizeFieldValidation(field.validation, field.options) }
          : {}),
      };
    });
  }

  private sanitizeFieldValidation(
    validation: AttributeFieldValidation,
    options?: string[],
  ): AttributeFieldValidation {
    const rawPairs = validation.exclusivePairs;
    if (!Array.isArray(rawPairs) || rawPairs.length === 0) {
      return validation;
    }
    const allowed = options ? new Set(options.filter(Boolean)) : null;
    const seen = new Set<string>();
    const cleaned: string[][] = [];
    for (const pair of rawPairs) {
      if (!Array.isArray(pair) || pair.length !== 2) {
        continue;
      }
      const [a, b] = pair;
      if (typeof a !== 'string' || typeof b !== 'string') {
        continue;
      }
      const left = a.trim();
      const right = b.trim();
      if (!left || !right || left === right) {
        continue;
      }
      if (allowed && (!allowed.has(left) || !allowed.has(right))) {
        continue;
      }
      const key = [left, right].sort().join('|||');
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      cleaned.push([left, right].sort());
    }
    cleaned.sort((p1, p2) => p1.join('|||').localeCompare(p2.join('|||')));
    const next = { ...validation };
    if (cleaned.length > 0) {
      next.exclusivePairs = cleaned;
    } else {
      delete next.exclusivePairs;
    }
    return next;
  }

  private achievementTypes(): Model<AchievementTypeDocument> {
    return this.connection.model<AchievementTypeDocument>(AchievementTypeEntity.name);
  }

  private systemInputSchema(
    criterionTypeCode: string,
    fields: AchievementAttributeField[],
  ): AchievementAttributeField[] {
    const mappings: Record<string, Record<string, string>> = {
      COMPETITION_AWARD: { awardRank: 'COMPETITION_AWARD_LEVEL' },
      CONDUCT_SCORE: { conductScore: 'CONDUCT_SCORE' },
      CREDIT_REGULATION: {
        creditsCompleted: 'CREDITS_PASSED',
        creditsFailedOrInProgress: 'CREDITS_FAILED',
      },
      EXTRACURRICULAR_ACTIVITY: { activityType: 'EXTRACURRICULAR_ACTIVITY_TYPE' },
      FOREIGN_LANGUAGE_CERTIFICATE: {
        certificateLevel: 'LANGUAGE_CERTIFICATE_LEVEL',
        score: 'LANGUAGE_CERTIFICATE_SCORE',
      },
      GPA: { gradePointAverage: 'GPA' },
      PROFESSIONAL_TRAINING: {
        durationHours: 'TRAINING_DURATION_HOURS',
        trainingType: 'TRAINING_TYPE',
      },
      SCIENTIFIC_PUBLICATION: {
        authorRole: 'AUTHOR_ROLE',
        publicationScope: 'PUBLICATION_TYPE_STATUS',
      },
    };
    const mapping = mappings[criterionTypeCode] ?? {};
    return fields.map((field) => ({ ...field, mapsTo: mapping[field.key] ?? field.mapsTo }));
  }

  private validateRulesForInput(
    dto: CriterionDto,
    definition: CriterionTypeDefinition | undefined,
    schema: AchievementAttributeField[],
  ): void {
    if (definition) {
      return;
    }
    const fieldsByMetric = new Map(
      schema.map((field) => [(field.mapsTo ?? field.key).toUpperCase(), field]),
    );
    for (const rule of dto.rules) {
      const field = fieldsByMetric.get(rule.metricCode.trim().toUpperCase());
      if (!field) {
        throw new BadRequestException(
          `Quy tắc chấm điểm dùng dữ liệu "${rule.metricCode}" không có trong biểu mẫu.`,
        );
      }
      if (rule.ruleType === 'NUMERIC_RANGE' && field.type !== 'number') {
        throw new BadRequestException(`"${field.label}" phải là kiểu Số để chấm theo khoảng.`);
      }
      if (rule.ruleType !== 'NUMERIC_RANGE' && field.type === 'number') {
        throw new BadRequestException(`"${field.label}" chỉ hỗ trợ chấm theo khoảng số.`);
      }
    }
  }

  private criterionFields(
    dto: CriterionDto,
    definition?: CriterionTypeDefinition,
    existingIsMandatory = false,
    input: { achievementTypeId: string | null; schema: AchievementAttributeField[] } = {
      achievementTypeId: null,
      schema: [],
    },
  ): Record<string, unknown> {
    const rawGpaConfig = definition?.code === 'GPA' ? dto.gpaConfig! : null;
    const gpaConfig = rawGpaConfig ? this.normalizeGpaConfigForStorage(rawGpaConfig) : null;
    const rawCreditConfig = definition?.code === 'CREDIT_REGULATION' ? dto.creditConfig! : null;
    const creditConfig = rawCreditConfig
      ? this.normalizeCreditConfigForStorage(rawCreditConfig)
      : null;
    const professionalTrainingConfig =
      definition?.code === 'PROFESSIONAL_TRAINING' ? dto.professionalTrainingConfig! : null;
    const maxScore = gpaConfig
      ? this.calculateGpaMaximumScore(gpaConfig)
      : creditConfig
        ? creditConfig.baseBonusScore + (creditConfig.additionalBonusScore ?? 0)
        : professionalTrainingConfig
          ? professionalTrainingConfig.baseBonusScore +
            (professionalTrainingConfig.additionalBonusScore ?? 0)
          : dto.maxScore;
    return {
      code: definition?.code ?? `CUSTOM_${uuidv7().replace(/-/g, '')}`,
      categoryCode: definition?.categoryCode ?? null,
      criterionTypeCode: definition?.code ?? null,
      achievementTypeId: input.achievementTypeId,
      inputSchema: input.schema,
      name: definition?.label ?? dto.name!.trim(),
      description: dto.description.trim(),
      maxScore: Types.Decimal128.fromString(String(maxScore)),
      weight: Types.Decimal128.fromString(String(dto.weight ?? 1)),
      isMandatory: dto.isMandatory ?? existingIsMandatory,
      gpaConfig,
      creditConfig,
      professionalTrainingConfig,
    };
  }

  private requireCriterionDefinition(dto: CriterionDto): CriterionTypeDefinition {
    if (!dto.categoryCode?.trim() || !dto.criterionTypeCode?.trim()) {
      throw new BadRequestException(
        'Vui lòng chọn nhóm tiêu chí và loại tiêu chí từ danh mục hệ thống.',
      );
    }
    const definition = findCriterionType(dto.criterionTypeCode);
    if (!definition || definition.categoryCode !== dto.categoryCode.trim().toUpperCase()) {
      throw new BadRequestException('Loại tiêu chí không thuộc nhóm tiêu chí đã chọn.');
    }
    return definition;
  }

  private resolveDefinitionForUpdate(
    criterion: EvaluationCriterionDocument,
    dto: CriterionDto,
  ): CriterionTypeDefinition | undefined {
    const requestedTypeCode = dto.criterionTypeCode?.trim().toUpperCase();
    const storedTypeCode = criterion.criterionTypeCode?.trim().toUpperCase();
    if (storedTypeCode && requestedTypeCode && storedTypeCode !== requestedTypeCode) {
      throw new ConflictException('Không thể thay đổi loại của một tiêu chí đã tạo.');
    }
    if (!requestedTypeCode && !storedTypeCode) {
      if (!dto.name?.trim()) {
        throw new BadRequestException('Tiêu chí dữ liệu cũ cần giữ nguyên tên khi cập nhật.');
      }
      return undefined;
    }
    const definition = findCriterionType(requestedTypeCode ?? storedTypeCode!);
    if (!definition) {
      throw new BadRequestException('Loại tiêu chí không còn tồn tại trong danh mục hệ thống.');
    }
    const requestedCategoryCode = dto.categoryCode?.trim().toUpperCase();
    if (requestedCategoryCode && requestedCategoryCode !== definition.categoryCode) {
      throw new BadRequestException('Loại tiêu chí không thuộc nhóm tiêu chí đã chọn.');
    }
    return definition;
  }

  private validateRulesForDefinition(dto: CriterionDto, definition: CriterionTypeDefinition): void {
    if (definition.code === 'GPA') {
      this.validateGpaConfig(dto.gpaConfig);
      return;
    }
    if (definition.code === 'CREDIT_REGULATION') {
      this.validateCreditConfig(dto.creditConfig);
      return;
    }
    if (definition.code === 'PROFESSIONAL_TRAINING') {
      this.validateProfessionalTrainingConfig(dto.professionalTrainingConfig);
      return;
    }
    if (definition.code === 'SCIENTIFIC_PUBLICATION') {
      this.validateScientificPublicationConfig(dto);
      return;
    }
    if (definition.code === 'FOREIGN_LANGUAGE_CERTIFICATE') {
      this.validateForeignLanguageConfig(dto);
      return;
    }
    if (dto.gpaConfig) {
      throw new BadRequestException('Cấu hình tăng GPA chỉ áp dụng cho loại tiêu chí GPA.');
    }
    if (dto.rules.length === 0) {
      throw new BadRequestException('Vui lòng cấu hình ít nhất một mức điểm quy đổi.');
    }
    const allowedRuleTypes = new Set(definition.allowedRuleTypes);
    dto.rules.forEach((rule, index) => {
      if (!allowedRuleTypes.has(rule.ruleType)) {
        throw new BadRequestException(
          `Cách so khớp ở mức điểm ${index + 1} không phù hợp với loại tiêu chí ${definition.label}.`,
        );
      }
      const metric = definition.metrics.find(
        (item) => item.code === rule.metricCode.trim().toUpperCase(),
      );
      if (!metric) {
        throw new BadRequestException(
          `Dữ liệu đầu vào ở mức điểm ${index + 1} không thuộc loại tiêu chí ${definition.label}.`,
        );
      }
      if (!metric.allowedRuleTypes.includes(rule.ruleType)) {
        throw new BadRequestException(
          `Cách so khớp ở mức điểm ${index + 1} không phù hợp với điều kiện ${metric.label}.`,
        );
      }
    });
  }

  private normalizeCreditConfigForStorage(
    dto: NonNullable<CriterionDto['creditConfig']>,
  ): NonNullable<CriterionDto['creditConfig']> {
    const perUnit =
      (dto as { scorePerUnit?: number }).scorePerUnit ??
      (dto as { pointsPerUnit?: number }).pointsPerUnit;
    if (perUnit === undefined) {
      return dto;
    }
    return { ...dto, pointsPerUnit: Number(perUnit), scorePerUnit: Number(perUnit) } as NonNullable<
      CriterionDto['creditConfig']
    >;
  }

  private validateGpaConfig(dto: CriterionDto['gpaConfig']): void {
    if (!dto) {
      throw new BadRequestException(
        'Vui lòng cấu hình GPA tối thiểu, đơn vị tăng, GPA tối đa và điểm quy đổi.',
      );
    }
    const perIncrement = this.resolveGpaPerIncrement(dto);
    if (
      dto.minimumGpa >= dto.maximumGpa ||
      dto.minimumGpa > dto.scale ||
      dto.maximumGpa !== dto.scale ||
      dto.gpaIncrement <= 0 ||
      dto.baseScore < 0 ||
      perIncrement === undefined ||
      perIncrement < 0
    ) {
      throw new BadRequestException(
        'Cấu hình GPA không hợp lệ. GPA tối thiểu phải nhỏ hơn thang điểm đã chọn, GPA tối đa phải bằng thang điểm đã chọn và đơn vị tăng phải lớn hơn 0.',
      );
    }
    const steps = (dto.maximumGpa - dto.minimumGpa) / dto.gpaIncrement;
    if (Math.abs(steps - Math.round(steps)) > 0.0000001) {
      throw new BadRequestException(
        'Khoảng từ GPA tối thiểu đến GPA tối đa phải chia hết cho đơn vị tăng GPA.',
      );
    }
  }

  private assertRuleSetViewer(user: AuthUser): void {
    const canView = user.roleCodes.some((roleCode) =>
      [
        'STUDENT',
        'SCHOOL_LEADERSHIP',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'FACULTY_ADMINISTRATOR',
        'SYSTEM_ADMINISTRATOR',
      ].includes(roleCode),
    );
    if (!canView) {
      throw new ForbiddenException('Bạn không có quyền xem bộ tiêu chí đánh giá.');
    }
  }

  private assertCanDeactivateRuleSet(user: AuthUser): void {
    const canDeactivate = user.roleCodes.some((roleCode) =>
      ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'SYSTEM_ADMINISTRATOR'].includes(roleCode),
    );
    if (!canDeactivate) {
      throw new ForbiddenException(
        'Chỉ Chủ nhiệm ngành hoặc Người phụ trách KSTN được dừng hoạt động bộ tiêu chí.',
      );
    }
  }

  private assertMajorHead(user: AuthUser): void {
    if (
      !user.roleCodes.some((roleCode) => ['MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR'].includes(roleCode))
    ) {
      throw new ForbiddenException('Bạn không có quyền xóa bộ tiêu chí.');
    }
  }

  private assertSystemAdministrator(user: AuthUser): void {
    if (!user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      throw new ForbiddenException('Chỉ Quản trị hệ thống được quản lý mẫu tiêu chí hệ thống.');
    }
  }

  private async getRuleSetScopeFilter(user: AuthUser): Promise<Record<string, unknown>> {
    if (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP')
    ) {
      return {};
    }

    const scope = await this.getUserOrganizationScope(user);
    const departments = [...new Set([...scope.facultyCodes, ...scope.departmentNames])];
    const linkedRuleSetIds = await this.getProgramLinkedRuleSetIds(user);

    return {
      $or: [
        { publicationScope: PublicationScope.SCHOOL_WIDE },
        {
          publicationScope: PublicationScope.DEPARTMENT,
          managingDepartment: { $in: departments },
        },
        {
          publicationScope: PublicationScope.SECTOR,
          managingDepartment: { $in: departments },
          majorCode: { $in: scope.majorCodes },
        },
        { majorCode: { $in: scope.majorCodes } },
        { ownerMajorHeadId: user.id },
        { allowedCoordinatorIds: user.id },
        { _id: { $in: [...linkedRuleSetIds] } },
      ],
    };
  }

  private async getUserOrganizationScope(user: AuthUser): Promise<UserOrganizationScope> {
    const assignedPrograms = user.programIds.length
      ? await this.programModel
          .find({ _id: { $in: user.programIds } })
          .select({ facultyCode: 1, majorCode: 1 })
          .lean()
          .exec()
      : [];
    const facultyCodes = new Set(user.facultyCodes.map((code) => code.trim().toUpperCase()));
    const majorCodes = new Set(user.majorCodes.map((code) => code.trim().toUpperCase()));
    for (const program of assignedPrograms) {
      facultyCodes.add(program.facultyCode);
      majorCodes.add(program.majorCode);
    }

    if (majorCodes.size) {
      const assignedMajors = await this.majorModel
        .find({ code: { $in: [...majorCodes] }, isActive: true })
        .select({ facultyCode: 1 })
        .lean()
        .exec();
      assignedMajors.forEach((major) => facultyCodes.add(major.facultyCode));
    }

    const faculties = facultyCodes.size
      ? await this.facultyModel
          .find({ code: { $in: [...facultyCodes] }, isActive: true })
          .select({ name: 1 })
          .lean()
          .exec()
      : [];

    return {
      departmentNames: faculties.map((faculty) => faculty.name),
      facultyCodes: [...facultyCodes],
      majorCodes: [...majorCodes],
    };
  }

  private async resolvePublicationMetadata(
    user: AuthUser,
    dto: CreateRuleSetDto,
  ): Promise<ResolvedPublicationMetadata> {
    const publicationScope = dto.publicationScope ?? PublicationScope.DEPARTMENT;
    const [userScope, faculties, majors] = await Promise.all([
      this.getUserOrganizationScope(user),
      this.facultyModel.find({ isActive: true }).lean().exec(),
      this.majorModel.find({ isActive: true }).lean().exec(),
    ]);
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const requestedDepartment = dto.managingDepartment?.trim();
    let faculty = requestedDepartment
      ? faculties.find((item) =>
          [item.code, item.name].some(
            (value) =>
              value.localeCompare(requestedDepartment, 'vi', { sensitivity: 'accent' }) === 0,
          ),
        )
      : undefined;

    if (!faculty && !requestedDepartment && userScope.facultyCodes.length === 1) {
      faculty = faculties.find((item) => item.code === userScope.facultyCodes[0]);
    }
    if (requestedDepartment && !faculty) {
      throw new BadRequestException('Khoa/viện chủ quản không tồn tại hoặc đã ngừng hoạt động.');
    }
    if (publicationScope !== PublicationScope.SCHOOL_WIDE && !faculty) {
      throw new BadRequestException(
        'Phạm vi ngành hoặc khoa yêu cầu một khoa/viện chủ quản hợp lệ.',
      );
    }
    if (faculty && !isSystemAdministrator && !userScope.facultyCodes.includes(faculty.code)) {
      throw new ForbiddenException(
        'Bạn không được tạo bộ tiêu chí ngoài khoa/viện được phân công.',
      );
    }

    const requestedMajorCode = dto.majorCode?.trim().toUpperCase();
    const requestedMajorName = dto.majorName?.trim();
    const facultyMajors = faculty
      ? majors.filter((item) => item.facultyCode === faculty.code)
      : majors;
    let major =
      requestedMajorCode || requestedMajorName
        ? facultyMajors.find(
            (item) =>
              (!requestedMajorCode || item.code === requestedMajorCode) &&
              (!requestedMajorName ||
                item.name.localeCompare(requestedMajorName, 'vi', { sensitivity: 'accent' }) === 0),
          )
        : undefined;

    if (!major && !requestedMajorCode && !requestedMajorName) {
      const assignedMajors = facultyMajors.filter((item) =>
        userScope.majorCodes.includes(item.code),
      );
      if (assignedMajors.length === 1) {
        major = assignedMajors[0];
      }
    }
    if ((requestedMajorCode || requestedMajorName) && !major) {
      throw new BadRequestException('Ngành áp dụng không tồn tại trong khoa/viện chủ quản.');
    }
    if (publicationScope === PublicationScope.SECTOR && !major) {
      throw new BadRequestException('Phạm vi ngành yêu cầu một ngành áp dụng hợp lệ.');
    }
    if (major && !isSystemAdministrator && !userScope.majorCodes.includes(major.code)) {
      throw new ForbiddenException(
        'Bạn không được tạo bộ tiêu chí ngoài ngành hoặc chương trình được phân công.',
      );
    }

    return {
      publicationScope,
      managingDepartment: faculty?.name,
      majorName: major?.name,
      majorCode: major?.code,
    };
  }

  private validateCreditConfig(dto: CriterionDto['creditConfig']): void {
    if (!dto) {
      throw new BadRequestException('Vui lòng cấu hình quy định về tín chỉ.');
    }
    const hasBonusThreshold = Number.isFinite(dto.bonusCreditThreshold);
    const hasAdditionalBonus = Number.isFinite(dto.additionalBonusScore);
    if (hasBonusThreshold !== hasAdditionalBonus) {
      throw new BadRequestException(
        'Tín chỉ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.',
      );
    }
    if (hasBonusThreshold && dto.bonusCreditThreshold! <= dto.minimumPassedCredits) {
      throw new BadRequestException('Tín chỉ thưởng thêm phải lớn hơn số tín chỉ tối thiểu.');
    }
    if (
      dto.allowFailedCredits &&
      (!Number.isFinite(dto.allowedFailedCredits) || !Number.isFinite(dto.penaltyPerFailedCredit))
    ) {
      throw new BadRequestException(
        'Vui lòng nhập giới hạn tín chỉ rớt và điểm trừ theo mỗi tín chỉ.',
      );
    }
  }

  private validateProfessionalTrainingConfig(
    dto: CriterionDto['professionalTrainingConfig'],
  ): void {
    if (!dto) {
      throw new BadRequestException('Vui lòng cấu hình quy định bồi dưỡng chuyên môn.');
    }
    if (!dto.allowOnline && !dto.allowOffline) {
      throw new BadRequestException('Chọn ít nhất một hình thức khóa học được chấp nhận.');
    }
    const hasAdditionalHours = Number.isFinite(dto.additionalBonusDurationHours);
    const hasAdditionalBonus = Number.isFinite(dto.additionalBonusScore);
    if (hasAdditionalHours !== hasAdditionalBonus) {
      throw new BadRequestException(
        'Số giờ thưởng thêm và điểm thưởng thêm phải được nhập cùng nhau.',
      );
    }
    if (hasAdditionalHours && dto.additionalBonusDurationHours! <= dto.minimumDurationHours) {
      throw new BadRequestException('Số giờ thưởng thêm phải lớn hơn số giờ tối thiểu.');
    }
  }

  private normalizeCriterionForDefinition(
    dto: CriterionDto,
    definition?: CriterionTypeDefinition,
  ): CriterionDto {
    if (definition?.code === 'FOREIGN_LANGUAGE_CERTIFICATE') {
      const maximumBaseScore = Math.max(
        0,
        ...dto.rules
          .filter((rule) => {
            const metricCode = rule.metricCode.trim().toUpperCase();
            return (
              metricCode === 'LANGUAGE_CERTIFICATE_LEVEL' ||
              metricCode === 'LANGUAGE_CERTIFICATE_SCORE'
            );
          })
          .map((rule) => (Number.isFinite(rule.convertedScore) ? rule.convertedScore : 0)),
      );
      // Bonus milestones are mutually exclusive alternatives. A student can
      // receive the highest matching bonus, rather than an unbounded sum.
      const maximumBonusScore = Math.max(
        0,
        ...dto.rules
          .filter((rule) => rule.metricCode.trim().toUpperCase() === 'LANGUAGE_CERTIFICATE_BONUS')
          .map((rule) => (Number.isFinite(rule.convertedScore) ? rule.convertedScore : 0)),
      );
      return {
        ...dto,
        maxScore: Number((maximumBaseScore + maximumBonusScore).toFixed(4)),
      };
    }

    if (definition?.code !== 'SCIENTIFIC_PUBLICATION') {
      return dto;
    }

    const maximumBaseScore = Math.max(
      0,
      ...dto.rules
        .filter((rule) => rule.metricCode.trim().toUpperCase() === 'PUBLICATION_TYPE_STATUS')
        .map((rule) => (Number.isFinite(rule.convertedScore) ? rule.convertedScore : 0)),
    );
    const maximumAuthorRoleScore = Math.max(
      0,
      ...dto.rules
        .filter((rule) => rule.metricCode.trim().toUpperCase() === 'AUTHOR_ROLE')
        .map((rule) => (Number.isFinite(rule.convertedScore) ? rule.convertedScore : 0)),
    );

    return {
      ...dto,
      maxScore: Number((maximumBaseScore + maximumAuthorRoleScore).toFixed(4)),
    };
  }

  private validateScientificPublicationConfig(dto: CriterionDto): void {
    const baseRules = dto.rules.filter(
      (rule) => rule.metricCode.trim().toUpperCase() === 'PUBLICATION_TYPE_STATUS',
    );
    const authorRoleRules = dto.rules.filter(
      (rule) => rule.metricCode.trim().toUpperCase() === 'AUTHOR_ROLE',
    );
    if (!baseRules.length) {
      throw new BadRequestException(
        'Vui lòng cấu hình ít nhất một mức điểm theo loại và trạng thái công bố.',
      );
    }
    if (!authorRoleRules.length) {
      throw new BadRequestException(
        'Vui lòng cấu hình ít nhất một mức điểm cộng theo vai trò tác giả.',
      );
    }

    for (const [index, rule] of baseRules.entries()) {
      if (rule.ruleType !== 'CATEGORY_MATCH') {
        throw new BadRequestException(`Mức công bố ${index + 1} phải dùng cách so khớp danh mục.`);
      }
      try {
        const [publicationType, publicationStatus] = JSON.parse(rule.categoryValue ?? '');
        if (
          !Array.isArray([publicationType, publicationStatus]) ||
          typeof publicationType !== 'string' ||
          !publicationType.trim() ||
          typeof publicationStatus !== 'string' ||
          !publicationStatus.trim()
        ) {
          throw new Error('invalid publication rule');
        }
      } catch {
        throw new BadRequestException(
          `Mức công bố ${index + 1} chưa có loại hoặc trạng thái hợp lệ.`,
        );
      }
    }
    for (const [index, rule] of authorRoleRules.entries()) {
      if (rule.ruleType !== 'CATEGORY_MATCH' || !rule.categoryValue?.trim()) {
        throw new BadRequestException(`Mức vai trò tác giả ${index + 1} chưa hợp lệ.`);
      }
    }
  }

  private validateForeignLanguageConfig(dto: CriterionDto): void {
    if (!dto.rules.length) {
      throw new BadRequestException(
        'Vui lòng cấu hình ít nhất một quy tắc quy đổi chứng chỉ ngoại ngữ.',
      );
    }

    const baseRules = dto.rules.filter((rule) => {
      const metricCode = rule.metricCode.trim().toUpperCase();
      return (
        metricCode === 'LANGUAGE_CERTIFICATE_LEVEL' || metricCode === 'LANGUAGE_CERTIFICATE_SCORE'
      );
    });
    if (!baseRules.length) {
      throw new BadRequestException(
        'Vui lòng cấu hình ít nhất một quy tắc quy đổi chứng chỉ ngoại ngữ cơ bản.',
      );
    }
    const duplicateConditions = new Set<string>();

    dto.rules.forEach((rule, index) => {
      const metricCode = rule.metricCode.trim().toUpperCase();

      // Preserve valid rules created by the legacy generic form. The new form
      // stores its composite condition as CATEGORY_MATCH because certificate
      // type and minimum threshold must be evaluated together.
      if (rule.ruleType === 'NUMERIC_RANGE') {
        if (metricCode !== 'LANGUAGE_CERTIFICATE_SCORE') {
          throw new BadRequestException(
            `Dữ liệu đầu vào ở quy tắc chứng chỉ ${index + 1} không hợp lệ.`,
          );
        }
        return;
      }
      if (
        !['CATEGORY_MATCH', 'EXACT_VALUE'].includes(rule.ruleType) ||
        !['LANGUAGE_CERTIFICATE_LEVEL', 'LANGUAGE_CERTIFICATE_BONUS'].includes(metricCode)
      ) {
        throw new BadRequestException(
          `Cách so khớp ở quy tắc chứng chỉ ${index + 1} không hợp lệ.`,
        );
      }

      const rawCondition = rule.categoryValue?.trim() ?? '';
      if (!rawCondition.startsWith('[')) {
        if (metricCode === 'LANGUAGE_CERTIFICATE_BONUS') {
          throw new BadRequestException(
            `Mốc thưởng chứng chỉ ${index + 1} có điều kiện không hợp lệ.`,
          );
        }
        // Backward-compatible category values from the former generic form.
        return;
      }

      let condition: unknown;
      try {
        condition = JSON.parse(rawCondition);
      } catch {
        throw new BadRequestException(`Quy tắc chứng chỉ ${index + 1} có điều kiện không hợp lệ.`);
      }
      if (
        !Array.isArray(condition) ||
        condition.length !== 4 ||
        !condition.every((item) => typeof item === 'string')
      ) {
        throw new BadRequestException(`Quy tắc chứng chỉ ${index + 1} có điều kiện không hợp lệ.`);
      }

      const [certificateTypeId, customCertificateName, minimumScore, recognizedLevel] =
        condition.map((item) => item.trim());
      if (
        !certificateTypeId ||
        (certificateTypeId === 'CUSTOM' && !customCertificateName) ||
        !minimumScore
      ) {
        throw new BadRequestException(
          `Quy tắc chứng chỉ ${index + 1} phải có loại chứng chỉ và mức điểm tối thiểu.`,
        );
      }

      if (certificateTypeId === 'TOEIC_4K') {
        const componentScores = minimumScore.match(/\d+(?:\.\d+)?/g)?.map(Number) ?? [];
        const componentMaximums = [495, 495, 200, 200];
        if (
          componentScores.length !== componentMaximums.length ||
          componentScores.some(
            (score, scoreIndex) =>
              !Number.isFinite(score) || score < 0 || score > componentMaximums[scoreIndex],
          )
        ) {
          throw new BadRequestException(
            `Quy tắc chứng chỉ ${index + 1} phải có đủ điểm Nghe, Đọc, Nói và Viết TOEIC trong giới hạn thang điểm.`,
          );
        }
      } else if (
        ['IELTS', 'TOEIC_2K', 'TOEFL_IBT', 'TOEFL_ITP', 'VSTEP'].includes(certificateTypeId) &&
        (!Number.isFinite(Number(minimumScore)) || Number(minimumScore) < 0)
      ) {
        throw new BadRequestException(`Mốc điểm ở quy tắc chứng chỉ ${index + 1} phải là số.`);
      }

      const duplicateKey = [
        metricCode,
        certificateTypeId === 'CUSTOM' ? customCertificateName : certificateTypeId,
        minimumScore,
        recognizedLevel,
      ]
        .map((item) => item.toLocaleUpperCase('vi'))
        .join('::');
      if (duplicateConditions.has(duplicateKey)) {
        throw new BadRequestException(
          `Quy tắc chứng chỉ ${index + 1} bị trùng loại chứng chỉ và mức đạt.`,
        );
      }
      duplicateConditions.add(duplicateKey);
    });
  }

  private resolveGpaPerIncrement(dto: NonNullable<CriterionDto['gpaConfig']>): number | undefined {
    const raw =
      (dto as { scorePerIncrement?: number }).scorePerIncrement ??
      (dto as { pointsPerIncrement?: number }).pointsPerIncrement;
    if (raw === undefined || raw === null) {
      return undefined;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  private normalizeGpaConfigForStorage(
    dto: NonNullable<CriterionDto['gpaConfig']>,
  ): NonNullable<CriterionDto['gpaConfig']> {
    const perIncrement = this.resolveGpaPerIncrement(dto);
    return {
      ...dto,
      ...(perIncrement === undefined
        ? {}
        : { pointsPerIncrement: perIncrement, scorePerIncrement: perIncrement }),
    } as NonNullable<CriterionDto['gpaConfig']>;
  }

  private calculateGpaMaximumScore(dto: NonNullable<CriterionDto['gpaConfig']>): number {
    const perIncrement = this.resolveGpaPerIncrement(dto) ?? 0;
    const steps = Math.round((dto.maximumGpa - dto.minimumGpa) / dto.gpaIncrement);
    return Number((dto.baseScore + steps * perIncrement).toFixed(4));
  }

  private async assertCriterionTypeAvailable(
    versionId: string,
    criterionTypeCode: string,
    excludingCriterionId?: string,
  ): Promise<void> {
    const duplicate = await this.criterionModel
      .exists({
        scoringRuleSetVersionId: versionId,
        criterionTypeCode,
        ...(excludingCriterionId ? { _id: { $ne: excludingCriterionId } } : {}),
      })
      .exec();
    if (duplicate) {
      throw new ConflictException('Loại tiêu chí này đã được thêm vào phiên bản hiện tại.');
    }
  }

  private resolveSystemCriteria(
    profile: {
      items: Array<{
        code: string;
        name: string;
        condition: string;
        pointsDescription: string;
        evidence: string;
      }>;
    },
    requestedCodes: string[],
  ) {
    const itemsByCode = new Map(profile.items.map((item) => [item.code, item]));
    const selectedItems = requestedCodes.map((code) => itemsByCode.get(code.trim().toUpperCase()));
    if (selectedItems.some((item) => !item)) {
      throw new NotFoundException('Một hoặc nhiều tiêu chí hệ thống không còn khả dụng.');
    }
    return selectedItems as Array<NonNullable<(typeof selectedItems)[number]>>;
  }

  private systemCriterionDescription(item: {
    condition: string;
    evidence: string;
    pointsDescription: string;
  }): string {
    return [
      `Mẫu hệ thống. Điều kiện: ${item.condition}`,
      `Điểm nguồn: ${item.pointsDescription}`,
      `Minh chứng: ${item.evidence}`,
      'Cần cấu hình điểm tối đa và quy tắc trước khi công bố.',
    ].join(' ');
  }

  private async insertRules(
    criterionId: string,
    dto: CriterionDto,
    session: ClientSession,
  ): Promise<void> {
    if (!dto.rules.length) {
      return;
    }
    await this.ruleModel.insertMany(
      dto.rules.map((rule) => ({
        _id: uuidv7(),
        evaluationCriterionId: criterionId,
        ruleType: rule.ruleType,
        metricCode: rule.metricCode.trim().toUpperCase(),
        minValue:
          rule.minValue === undefined ? null : Types.Decimal128.fromString(String(rule.minValue)),
        minInclusive: rule.minInclusive ?? null,
        maxValue:
          rule.maxValue === undefined ? null : Types.Decimal128.fromString(String(rule.maxValue)),
        maxInclusive: rule.maxInclusive ?? null,
        categoryValue: rule.categoryValue?.trim() || null,
        convertedScore: Types.Decimal128.fromString(String(rule.convertedScore)),
      })),
      { session },
    );
  }

  private async createCriterionSnapshot(
    sourceCriterion: Record<string, any>,
    targetVersionId: string,
    session: ClientSession,
  ): Promise<string> {
    const sourceRulesId = sourceCriterion.rulesSourceCriterionId ?? sourceCriterion._id;
    const sourceRules = await this.ruleModel
      .find({ evaluationCriterionId: sourceRulesId })
      .sort({ createdAt: 1 })
      .session(session)
      .lean()
      .exec();

    if (sourceCriterion.rulesContentHash && sourceRules.length === 0) {
      throw new ConflictException(
        `Tiêu chí ${sourceCriterion.name ?? sourceCriterion.code} đã mất dữ liệu quy tắc nguồn. Vui lòng cấu hình và lưu lại tiêu chí trước khi sao chép.`,
      );
    }

    const criterionId = uuidv7();
    const rulesContentHash =
      sourceCriterion.rulesContentHash ?? this.computeRulesContentHash(sourceRules);
    await this.criterionModel.create(
      [
        {
          _id: criterionId,
          scoringRuleSetVersionId: targetVersionId,
          code: sourceCriterion.code,
          categoryCode: sourceCriterion.categoryCode ?? null,
          criterionTypeCode: sourceCriterion.criterionTypeCode ?? null,
          achievementTypeId: sourceCriterion.achievementTypeId ?? null,
          inputSchema: sourceCriterion.inputSchema ?? [],
          scoring: sourceCriterion.scoring ?? { groups: [] },
          formLayout: sourceCriterion.formLayout ?? null,
          templateCode: sourceCriterion.templateCode ?? null,
          name: sourceCriterion.name,
          description: sourceCriterion.description,
          maxScore: sourceCriterion.maxScore,
          weight: sourceCriterion.weight,
          isMandatory: sourceCriterion.isMandatory ?? false,
          allowMultipleEvidence: sourceCriterion.allowMultipleEvidence ?? false,
          gpaConfig: sourceCriterion.gpaConfig ?? null,
          creditConfig: sourceCriterion.creditConfig ?? null,
          professionalTrainingConfig: sourceCriterion.professionalTrainingConfig ?? null,
          rulesContentHash,
          rulesSourceCriterionId: null,
        },
      ],
      { session },
    );

    if (sourceRules.length) {
      await this.ruleModel.insertMany(
        sourceRules.map((rule) => ({
          _id: uuidv7(),
          evaluationCriterionId: criterionId,
          ruleType: rule.ruleType,
          metricCode: rule.metricCode,
          minValue: rule.minValue,
          minInclusive: rule.minInclusive,
          maxValue: rule.maxValue,
          maxInclusive: rule.maxInclusive,
          categoryValue: rule.categoryValue,
          convertedScore: rule.convertedScore,
        })),
        { session },
      );
    }

    return criterionId;
  }

  private async touchVersion(id: string, session: ClientSession): Promise<void> {
    await this.versionModel.updateOne(
      { _id: id },
      { $set: { updatedAt: new Date() } },
      { session },
    );
  }

  private async createAudit(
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

  private computeRulesContentHash(
    rules: Array<{
      ruleType: string;
      metricCode: string;
      minValue?: number | string | Types.Decimal128 | null;
      minInclusive?: boolean | null;
      maxValue?: number | string | Types.Decimal128 | null;
      maxInclusive?: boolean | null;
      categoryValue?: string | null;
      convertedScore: number | string | Types.Decimal128;
    }>,
  ): string | null {
    if (!rules || rules.length === 0) {
      return null;
    }
    const normalized = rules.map((r) => ({
      ruleType: String(r.ruleType).trim().toUpperCase(),
      metricCode: String(r.metricCode).trim().toUpperCase(),
      minValue: r.minValue !== undefined && r.minValue !== null ? String(r.minValue).trim() : null,
      minInclusive: r.minInclusive ?? null,
      maxValue: r.maxValue !== undefined && r.maxValue !== null ? String(r.maxValue).trim() : null,
      maxInclusive: r.maxInclusive ?? null,
      categoryValue: r.categoryValue ? String(r.categoryValue).trim() : null,
      convertedScore: String(r.convertedScore).trim(),
    }));

    normalized.sort((a, b) => {
      const kA = `${a.metricCode}::${a.ruleType}::${a.categoryValue ?? ''}::${a.minValue ?? ''}::${a.maxValue ?? ''}::${a.convertedScore}`;
      const kB = `${b.metricCode}::${b.ruleType}::${b.categoryValue ?? ''}::${b.minValue ?? ''}::${b.maxValue ?? ''}::${b.convertedScore}`;
      return kA.localeCompare(kB, 'vi');
    });

    return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
  }

  private async deleteCriteriaWithOwnershipTransfer(
    criterionIds: string[],
    session: ClientSession,
  ): Promise<void> {
    if (!criterionIds.length) {
      return;
    }
    for (const id of criterionIds) {
      const criterion = await this.criterionModel.findById(id).session(session).lean().exec();
      if (!criterion) {
        continue;
      }

      const isOwner = !criterion.rulesSourceCriterionId;
      if (isOwner) {
        const dependent = await this.criterionModel
          .findOne({ rulesSourceCriterionId: id, _id: { $nin: criterionIds } })
          .session(session)
          .exec();
        if (dependent) {
          await this.ruleModel.updateMany(
            { evaluationCriterionId: id },
            { $set: { evaluationCriterionId: dependent._id } },
            { session },
          );
          await this.criterionModel.updateOne(
            { _id: dependent._id },
            { $set: { rulesSourceCriterionId: null } },
            { session },
          );
          await this.criterionModel.updateMany(
            { rulesSourceCriterionId: id, _id: { $nin: [...criterionIds, dependent._id] } },
            { $set: { rulesSourceCriterionId: dependent._id } },
            { session },
          );
        } else {
          await this.ruleModel.deleteMany({ evaluationCriterionId: id }, { session });
        }
      }
    }
    await this.criterionModel.deleteMany({ _id: { $in: criterionIds } }, { session });
  }

  private mapVersion(
    version: Record<string, any>,
    usage?: RuleSetVersionUsage,
  ): RuleSetVersionResponse {
    return {
      id: version._id,
      ruleSetId: version.scoringRuleSetId,
      versionNumber: version.versionNumber,
      status: version.status,
      createdAt: new Date(version.createdAt).toISOString(),
      updatedAt: new Date(version.updatedAt).toISOString(),
      publishedAt: version.publishedAt ? new Date(version.publishedAt).toISOString() : null,
      archivedAt: version.archivedAt ? new Date(version.archivedAt).toISOString() : null,
      isActive: version.isActive !== false,
      scoringPolicy: version.scoringPolicy ?? 'LEGACY',
      ...(usage ? { usage } : {}),
    };
  }

  private emptyVersionUsage(): RuleSetVersionUsage {
    return {
      evaluationCycleCount: 0,
      applicationCount: 0,
      externalRuleSourceReferenceCount: 0,
      isInUse: false,
    };
  }

  /**
   * Counts, per version, every link that makes the version binding: training programs,
   * evaluation cycles, submitted applications and criteria of other versions that still
   * inherit its rules. A version with no link may be edited or deleted in place.
   */
  private async collectVersionUsage(
    versionIds: string[],
    session?: ClientSession,
  ): Promise<Map<string, RuleSetVersionUsage>> {
    const usageByVersion = new Map<string, RuleSetVersionUsage>(
      versionIds.map((versionId) => [versionId, this.emptyVersionUsage()]),
    );
    if (!versionIds.length) {
      return usageByVersion;
    }
    const aggregateOptions = session ? { session } : {};

    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: { $in: versionIds } })
      .select({ _id: 1, scoringRuleSetVersionId: 1 })
      .session(session ?? null)
      .lean()
      .exec();
    const versionByCriterionId = new Map(
      criteria.map((criterion) => [criterion._id, criterion.scoringRuleSetVersionId]),
    );

    const [cycles, applicationCounts, inheritingCriteria] = await Promise.all([
      this.evaluationCycleModel
        .find({
          $or: [
            { scoringRuleSetVersionId: { $in: versionIds } },
            { 'scoringRuleSetVersionHistory.versionId': { $in: versionIds } },
          ],
        })
        .select({ scoringRuleSetVersionId: 1, scoringRuleSetVersionHistory: 1 })
        .session(session ?? null)
        .lean()
        .exec(),
      this.applicationModel
        .aggregate<{ _id: string; count: number }>(
          [
            { $match: { scoringRuleSetVersionId: { $in: versionIds } } },
            { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
          ],
          aggregateOptions,
        )
        .exec(),
      versionByCriterionId.size
        ? this.criterionModel
            .find({ rulesSourceCriterionId: { $in: [...versionByCriterionId.keys()] } })
            .select({ rulesSourceCriterionId: 1, scoringRuleSetVersionId: 1 })
            .session(session ?? null)
            .lean()
            .exec()
        : [],
    ]);

    for (const cycle of cycles) {
      const linkedVersionIds = new Set([
        cycle.scoringRuleSetVersionId,
        ...(cycle.scoringRuleSetVersionHistory ?? []).map((item) => item.versionId),
      ]);
      for (const versionId of linkedVersionIds) {
        const usage = usageByVersion.get(versionId);
        if (usage) {
          usage.evaluationCycleCount += 1;
        }
      }
    }
    for (const row of applicationCounts) {
      const usage = usageByVersion.get(row._id);
      if (usage) {
        usage.applicationCount += row.count;
      }
    }
    for (const criterion of inheritingCriteria) {
      const sourceVersionId = versionByCriterionId.get(criterion.rulesSourceCriterionId!);
      if (!sourceVersionId || sourceVersionId === criterion.scoringRuleSetVersionId) {
        continue;
      }
      const usage = usageByVersion.get(sourceVersionId);
      if (usage) {
        usage.externalRuleSourceReferenceCount += 1;
      }
    }
    for (const usage of usageByVersion.values()) {
      usage.isInUse =
        usage.evaluationCycleCount > 0 ||
        usage.applicationCount > 0 ||
        usage.externalRuleSourceReferenceCount > 0;
    }
    return usageByVersion;
  }

  private async getVersionUsage(
    versionId: string,
    session?: ClientSession,
  ): Promise<RuleSetVersionUsage> {
    const usageByVersion = await this.collectVersionUsage([versionId], session);
    return usageByVersion.get(versionId) ?? this.emptyVersionUsage();
  }

  private paginateReusableSources(
    sources: ReusableSourceSummary[],
    page: number,
    limit: number,
  ): ReusableSourceListResponse {
    return {
      items: sources.slice((page - 1) * limit, page * limit),
      pagination: this.pagination(page, limit, sources.length),
    };
  }

  private pagination(page: number, limit: number, total: number) {
    const totalPages = Math.ceil(total / limit);
    return {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  private mapReusableSource(source: Record<string, any>): ReusableSourceSummary {
    const kind: ReusableSourceKind = source.isSystemTemplate ? 'SYSTEM' : 'RULE_SET';
    return {
      id: source._id,
      kind,
      name: source.name,
      entryCohortCode: source.entryCohortCode,
      ...(source.templateKind ? { templateKind: source.templateKind } : {}),
    };
  }

  private mapReusableCriterion(
    criterion: Record<string, any>,
    ruleCount: number,
  ): ReusableCriterionSummary {
    const { rules: _, ...summary } = this.mapCriterion(criterion, []);
    return { ...summary, ruleCount };
  }

  private mapCriterionDefinition(definition: Record<string, any>): CriterionDefinitionResponse {
    return {
      id: String(definition._id),
      code: definition.code,
      name: definition.name,
      description: definition.description ?? '',
      configurationType: definition.configurationType ?? 'STANDARD',
      attributesSchema: definition.attributesSchema ?? [],
      schemas: definition.schemas ?? [],
      currentSchemaVersion: definition.currentSchemaVersion ?? 1,
      createdByUserId: definition.createdByUserId ?? null,
      facultyCode: definition.facultyCode ?? null,
      isCriterionDefinition: true,
      majorCode: definition.majorCode ?? null,
      publicationScope: definition.publicationScope,
    };
  }

  private mapGpaConfigForResponse(config: Record<string, any> | null): Record<string, any> | null {
    if (!config) {
      return null;
    }
    const perIncrement = config.scorePerIncrement ?? config.pointsPerIncrement;
    if (perIncrement === undefined) {
      return config;
    }
    return {
      ...config,
      pointsPerIncrement: Number(perIncrement),
      scorePerIncrement: Number(perIncrement),
    };
  }

  private mapCreditConfigForResponse(
    config: Record<string, any> | null,
  ): Record<string, any> | null {
    if (!config) {
      return null;
    }
    const perUnit = config.scorePerUnit ?? config.pointsPerUnit;
    if (perUnit === undefined) {
      return config;
    }
    return { ...config, pointsPerUnit: Number(perUnit), scorePerUnit: Number(perUnit) };
  }

  private mapCriterion(
    criterion: Record<string, any>,
    rules: ScoringRuleResponse[],
  ): EvaluationCriterionResponse {
    return {
      id: criterion._id,
      versionId: criterion.scoringRuleSetVersionId,
      code: criterion.code,
      categoryCode: criterion.categoryCode ?? null,
      criterionTypeCode: criterion.criterionTypeCode ?? null,
      achievementTypeId: criterion.achievementTypeId ?? null,
      inputSchema: criterion.inputSchema ?? [],
      scoring: criterion.scoring ?? { groups: [] },
      formLayout: criterion.formLayout ?? null,
      templateCode: criterion.templateCode ?? null,
      name: criterion.name,
      description: criterion.description,
      maxScore: Number(criterion.maxScore.toString()),
      weight: Number(criterion.weight.toString()),
      isMandatory: criterion.isMandatory ?? false,
      allowMultipleEvidence: criterion.allowMultipleEvidence ?? false,
      gpaConfig: this.mapGpaConfigForResponse(criterion.gpaConfig ?? null) as never,
      creditConfig: this.mapCreditConfigForResponse(criterion.creditConfig ?? null) as never,
      professionalTrainingConfig: criterion.professionalTrainingConfig ?? null,
      rules,
      createdAt: new Date(criterion.createdAt).toISOString(),
      updatedAt: new Date(criterion.updatedAt).toISOString(),
    };
  }

  async findActiveRuleSetsForCoordinators(coordinatorIds: string[]): Promise<
    Array<{
      _id: string;
      allowedCoordinatorIds?: string[];
      name: string;
      entryCohortCode: string | null;
    }>
  > {
    if (!coordinatorIds.length) {
      return [];
    }
    const ruleSets = await this.ruleSetModel
      .find({
        allowedCoordinatorIds: { $in: coordinatorIds },
        deletedAt: null,
        isActive: true,
      })
      .select({ _id: 1, allowedCoordinatorIds: 1, name: 1, entryCohortCode: 1 })
      .lean<
        Array<{
          _id: string;
          allowedCoordinatorIds?: string[];
          name: string;
          entryCohortCode: string | null;
        }>
      >()
      .exec();
    return ruleSets;
  }

  async findRuleSetsForCoordinatorOptions(
    isAllScope: boolean,
    userFacultyCodes: string[],
    userMajorCodes: string[],
    userId: string,
  ): Promise<
    Array<{ _id: string; majorCode?: string; name: string; entryCohortCode?: string | null }>
  > {
    const query: Record<string, unknown> = {
      deletedAt: null,
      isActive: true,
    };
    if (!isAllScope) {
      const orConditions: Array<Record<string, unknown>> = [];
      if (userFacultyCodes.length) {
        orConditions.push({ facultyCode: { $in: userFacultyCodes } });
      }
      if (userMajorCodes.length) {
        orConditions.push({ majorCode: { $in: userMajorCodes } });
      }
      orConditions.push({ ownerMajorHeadId: userId });
      query.$or = orConditions;
    }
    const ruleSets = await this.ruleSetModel
      .find(query)
      .select({ _id: 1, majorCode: 1, name: 1, entryCohortCode: 1 })
      .sort({ name: 1 })
      .lean<
        Array<{ _id: string; majorCode?: string; name: string; entryCohortCode?: string | null }>
      >()
      .exec();
    return ruleSets;
  }

  async syncCoordinatorRuleSets(
    coordinatorId: string,
    targetRuleSetIds: string[],
    user: AuthUser,
    isAllScope: boolean,
    session?: ClientSession,
  ): Promise<void> {
    if (!isAllScope) {
      const orConditions: Array<Record<string, unknown>> = [];
      if (user.facultyCodes.length) {
        orConditions.push({ facultyCode: { $in: user.facultyCodes } });
      }
      if (user.majorCodes.length) {
        orConditions.push({ majorCode: { $in: user.majorCodes } });
      }
      orConditions.push({ ownerMajorHeadId: user.id });

      const ruleSetsInScope = await this.ruleSetModel
        .find({
          _id: { $in: targetRuleSetIds },
          deletedAt: null,
          $or: orConditions,
        })
        .select({ _id: 1 })
        .session(session ?? null)
        .lean()
        .exec();

      if (ruleSetsInScope.length !== targetRuleSetIds.length) {
        throw new ValidationDomainError(
          ErrorCode.FORBIDDEN_ACTION,
          'Một hoặc nhiều bộ tiêu chí không thuộc thẩm quyền của bạn.',
        );
      }

      await this.ruleSetModel.updateMany(
        {
          _id: { $nin: targetRuleSetIds },
          allowedCoordinatorIds: coordinatorId,
          $or: orConditions,
        },
        { $pull: { allowedCoordinatorIds: coordinatorId } },
        { session: session ?? undefined },
      );
    }

    if (targetRuleSetIds.length) {
      await this.ruleSetModel.updateMany(
        { _id: { $in: targetRuleSetIds } },
        { $addToSet: { allowedCoordinatorIds: coordinatorId } },
        { session: session ?? undefined },
      );
    }
  }

  async removeCoordinatorFromAllRuleSets(
    coordinatorId: string,
    session?: ClientSession,
  ): Promise<void> {
    await this.ruleSetModel.updateMany(
      { allowedCoordinatorIds: coordinatorId },
      { $pull: { allowedCoordinatorIds: coordinatorId } },
      { session: session ?? undefined },
    );
  }

  private mapRule(
    rule: ScoringRuleDocument | ScoringRuleEntity | (Record<string, unknown> & { _id?: unknown }),
  ): ScoringRuleResponse {
    const raw = rule as Record<string, unknown>;
    return {
      id: String(raw._id),
      ruleType: raw.ruleType as ScoringRuleResponse['ruleType'],
      metricCode: raw.metricCode as string,
      minValue:
        raw.minValue !== undefined && raw.minValue !== null ? Number(String(raw.minValue)) : null,
      minInclusive: typeof raw.minInclusive === 'boolean' ? raw.minInclusive : null,
      maxValue:
        raw.maxValue !== undefined && raw.maxValue !== null ? Number(String(raw.maxValue)) : null,
      maxInclusive: typeof raw.maxInclusive === 'boolean' ? raw.maxInclusive : null,
      categoryValue: typeof raw.categoryValue === 'string' ? raw.categoryValue : null,
      convertedScore: Number(String(raw.convertedScore ?? 0)),
    };
  }
}
