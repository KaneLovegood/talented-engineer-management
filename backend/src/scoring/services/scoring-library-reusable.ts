import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';

import type { AchievementAttributeField } from '../../achievements/achievement.types';
import type { AuthUser } from '../../auth/auth.types';
import { type FacultyDocument, flattenFacultyMajors } from '../../programs/schemas/faculty.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import {
  type TemplateLibraryDocument,
  TemplateLibraryEntity,
  type TemplatePublicationScope,
} from '../../template-library/schemas/template-library.schema';
import type { CopyCriteriaOptions } from '../dto/copy-criteria.dto';
import type { PublicationScope } from '../schemas/scoring-set.schema';
import type { EmbeddedEvaluationCriterion } from '../schemas/scoring-set-version.schema';
import type {
  EvaluationCriterionResponse,
  ReusableCriteriaListResponse,
  ReusableCriterionSummary,
  ReusableSourceSummary,
  ReusableSourceVersionsResponse,
  RuleSetFormTemplateResponse,
} from '../scoring.types';
import { pagination } from './scoring-mappers';
import type { RuleSetBundleCopy } from './scoring-rule-set-bundle-copy';

const LIBRARY_CRITERION_ID_REGEX =
  /^lib:([0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}):(\d+)$/i;

const VALID_TEMPLATE_KINDS = new Set(['ADMISSION', 'PROMOTION', 'COMPLETION']);

export function formatLibraryCriterionId(templateId: string, index: number): string {
  return `lib:${templateId}:${index}`;
}

export function parseLibraryCriterionId(
  criterionId: string,
): { index: number; templateId: string } | null {
  const match = LIBRARY_CRITERION_ID_REGEX.exec(criterionId.trim());
  if (!match) {
    return null;
  }
  const index = Number(match[2]);
  if (!Number.isInteger(index) || index < 0) {
    return null;
  }
  return { index, templateId: match[1] };
}

function normalizeCohortCode(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  return /^K/i.test(trimmed) ? `K${trimmed.slice(1)}` : `K${trimmed}`;
}

function normalizeTemplateKind(raw: unknown): 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const upper = raw.trim().toUpperCase();
  return VALID_TEMPLATE_KINDS.has(upper)
    ? (upper as 'ADMISSION' | 'PROMOTION' | 'COMPLETION')
    : undefined;
}

function extractRawCriteria(content: Record<string, unknown>): Array<Record<string, any>> {
  return Array.isArray(content.criteria) ? (content.criteria as Array<Record<string, any>>) : [];
}

function extractRawFormTemplate(content: Record<string, unknown>): Record<string, unknown> | null {
  if (content.applicationFormTemplate && typeof content.applicationFormTemplate === 'object') {
    return content.applicationFormTemplate as Record<string, unknown>;
  }
  if (Array.isArray(content.blocks) && content.blocks.length > 0) {
    return { blocks: content.blocks };
  }
  return null;
}

function mapRawLibraryCriterion(
  template: TemplateLibraryEntity,
  item: Record<string, any>,
  index: number,
): EvaluationCriterionResponse {
  const id = formatLibraryCriterionId(template._id, index);
  const inputSchema = Array.isArray(item.inputSchema)
    ? (item.inputSchema as AchievementAttributeField[])
    : Array.isArray(item.inputDefinition?.fields)
      ? (item.inputDefinition.fields as AchievementAttributeField[])
      : [];
  const createdAt = item.createdAt
    ? new Date(item.createdAt).toISOString()
    : new Date(template.createdAt ?? Date.now()).toISOString();
  const updatedAt = item.updatedAt
    ? new Date(item.updatedAt).toISOString()
    : new Date(template.updatedAt ?? Date.now()).toISOString();

  return {
    id,
    versionId: template._id,
    code: String(item.code ?? '').trim() || id,
    categoryCode: item.categoryCode ? String(item.categoryCode).trim().toUpperCase() : null,
    criterionTypeCode: item.criterionTypeCode
      ? String(item.criterionTypeCode).trim().toUpperCase()
      : null,
    achievementTypeId: null,
    inputSchema,
    scoring: item.scoring && typeof item.scoring === 'object' ? item.scoring : { groups: [] },
    formLayout: item.formLayout ?? null,
    templateCode: item.templateCode ? String(item.templateCode).trim().toUpperCase() : null,
    name: String(item.name ?? '').trim() || 'Tiêu chí đánh giá',
    description: String(item.description ?? '').trim(),
    maxScore: Number(item.maxScore ?? 0),
    weight: Number(item.weight ?? 1),
    isMandatory: Boolean(item.isMandatory),
    allowMultipleEvidence: Boolean(
      item.allowMultipleEvidence ?? item.inputDefinition?.allowMultipleEvidence,
    ),
    gpaConfig: item.gpaConfig ?? null,
    creditConfig: item.creditConfig ?? null,
    professionalTrainingConfig: item.professionalTrainingConfig ?? null,
    rules: [],
    createdAt,
    updatedAt,
  };
}

/**
 * Cầu nối tái sử dụng giữa Thư viện mẫu (`template_library`, templateType = CRITERIA)
 * và luồng "Dùng lại tiêu chí" trong Tạo/Quản lý bộ tiêu chí.
 */
export class ScoringLibraryReusable {
  constructor(
    private readonly connection: Connection,
    private readonly facultyModel: Model<FacultyDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly bundleCopy: RuleSetBundleCopy,
  ) {}

  private getTemplateModel(): Model<TemplateLibraryDocument> | null {
    if (typeof this.connection?.model !== 'function') {
      return null;
    }
    try {
      return this.connection.model<TemplateLibraryDocument>(TemplateLibraryEntity.name);
    } catch {
      return null;
    }
  }

  async buildVisibilityFilter(
    user: AuthUser,
    session?: ClientSession,
  ): Promise<Record<string, unknown>> {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return {};
    }
    const facultyCodes = new Set(
      (user.facultyCodes ?? []).map((code) => code.trim().toUpperCase()).filter(Boolean),
    );
    const majorCodes = new Set(
      (user.majorCodes ?? []).map((code) => code.trim().toUpperCase()).filter(Boolean),
    );

    if (user.programIds?.length && typeof this.programModel?.find === 'function') {
      const programQuery = this.programModel
        .find({ _id: { $in: user.programIds } })
        .select({ facultyCode: 1, majorCode: 1 });
      if (session && typeof programQuery.session === 'function') {
        programQuery.session(session);
      }
      const programs = await programQuery.lean().exec();
      for (const program of programs ?? []) {
        if (program.facultyCode) {
          facultyCodes.add(program.facultyCode.trim().toUpperCase());
        }
        if (program.majorCode) {
          majorCodes.add(program.majorCode.trim().toUpperCase());
        }
      }
    }

    if (majorCodes.size && typeof this.facultyModel?.find === 'function') {
      const facultyQuery = this.facultyModel
        .find({ 'majors.code': { $in: [...majorCodes] } })
        .select({ code: 1, majors: 1 });
      if (session && typeof facultyQuery.session === 'function') {
        facultyQuery.session(session);
      }
      const matchingFaculties = await facultyQuery.lean().exec();
      for (const major of flattenFacultyMajors(matchingFaculties ?? [])) {
        if (majorCodes.has(major.code)) {
          facultyCodes.add(major.facultyCode);
        }
      }
    }

    const facultyList = [...facultyCodes];
    const majorList = [...majorCodes];
    return {
      $or: [
        { publicationScope: 'SCHOOL_WIDE' },
        { ownerId: user.id },
        ...(facultyList.length
          ? [{ publicationScope: 'DEPARTMENT', facultyCode: { $in: facultyList } }]
          : []),
        ...(majorList.length
          ? [{ publicationScope: 'SECTOR', majorCode: { $in: majorList } }]
          : []),
      ],
    };
  }

  mapSourceSummary(template: TemplateLibraryEntity): ReusableSourceSummary {
    const content = (template.content ?? {}) as Record<string, unknown>;
    const rawCriteria = extractRawCriteria(content);
    const templateKind = normalizeTemplateKind(content.templateKind);
    const rawForm = extractRawFormTemplate(content);
    const managingDepartment =
      typeof content.managingDepartment === 'string' && content.managingDepartment.trim()
        ? content.managingDepartment.trim()
        : null;

    return {
      id: template._id,
      kind: 'SYSTEM',
      sourceOrigin: 'TEMPLATE_LIBRARY',
      name: template.name,
      description: template.description ?? '',
      entryCohortCode: normalizeCohortCode(content.applicableCohort),
      ...(templateKind ? { templateKind } : {}),
      criterionCount: rawCriteria.length,
      publicationScope: template.publicationScope as TemplatePublicationScope as PublicationScope,
      facultyCode: template.facultyCode ?? null,
      majorCode: template.majorCode ?? null,
      managingDepartment,
      hasFormTemplate: Boolean(rawForm),
    };
  }

  async listCriteriaSources(user: AuthUser, search?: string): Promise<ReusableSourceSummary[]> {
    const templateModel = this.getTemplateModel();
    if (!templateModel) {
      return [];
    }
    const visibilityFilter = await this.buildVisibilityFilter(user);
    const filters: Array<Record<string, unknown>> = [
      { templateType: 'CRITERIA', isActive: true },
      visibilityFilter,
    ];
    if (search?.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filters.push({
        $or: [
          { name: regex },
          { description: regex },
          { facultyCode: regex },
          { majorCode: regex },
          { 'content.applicableCohort': regex },
          { 'content.templateKind': regex },
          { 'content.managingDepartment': regex },
        ],
      });
    }
    const templates = await templateModel
      .find({ $and: filters })
      .sort({ updatedAt: -1, name: 1 })
      .lean()
      .exec();

    const summaries: ReusableSourceSummary[] = [];
    for (const template of templates) {
      const summary = this.mapSourceSummary(template);
      if ((summary.criterionCount ?? 0) > 0) {
        summaries.push(summary);
      }
    }
    return summaries;
  }

  async findVisibleTemplate(
    user: AuthUser,
    templateId: string,
    session?: ClientSession,
  ): Promise<TemplateLibraryEntity | null> {
    const templateModel = this.getTemplateModel();
    if (!templateModel) {
      return null;
    }
    const visibilityFilter = await this.buildVisibilityFilter(user, session);
    const query = templateModel.findOne({
      _id: templateId,
      templateType: 'CRITERIA',
      isActive: true,
      ...visibilityFilter,
    });
    if (session && typeof query.session === 'function') {
      query.session(session);
    }
    return query.lean().exec();
  }

  mapSourceVersions(template: TemplateLibraryEntity): ReusableSourceVersionsResponse {
    const createdAt = new Date(template.createdAt ?? Date.now()).toISOString();
    const updatedAt = new Date(template.updatedAt ?? Date.now()).toISOString();
    return {
      source: this.mapSourceSummary(template),
      items: [
        {
          id: template._id,
          ruleSetId: template._id,
          versionNumber: 1,
          status: 'PUBLISHED',
          createdAt,
          updatedAt,
          publishedAt: updatedAt,
          archivedAt: null,
          isActive: true,
          editingForActiveCycles: false,
          scoringPolicy: 'SUBMITTED_ONLY',
        },
      ],
    };
  }

  listTemplateCriteria(
    template: TemplateLibraryEntity,
    page: number,
    limit: number,
  ): ReusableCriteriaListResponse {
    const content = (template.content ?? {}) as Record<string, unknown>;
    const rawCriteria = extractRawCriteria(content);
    const total = rawCriteria.length;
    const skip = (page - 1) * limit;
    const items: ReusableCriterionSummary[] = rawCriteria
      .slice(skip, skip + limit)
      .map((item, offset) => {
        const { rules: _rules, ...summary } = mapRawLibraryCriterion(template, item, skip + offset);
        return { ...summary, ruleCount: 0 };
      });
    return { items, pagination: pagination(page, limit, total) };
  }

  async getCriterionDetail(
    user: AuthUser,
    criterionId: string,
  ): Promise<EvaluationCriterionResponse> {
    const parsed = parseLibraryCriterionId(criterionId);
    if (!parsed) {
      throw new NotFoundException('Không tìm thấy tiêu chí nguồn.');
    }
    const template = await this.findVisibleTemplate(user, parsed.templateId);
    if (!template) {
      throw new NotFoundException('Không tìm thấy tiêu chí nguồn trong phạm vi của bạn.');
    }
    const rawCriteria = extractRawCriteria((template.content ?? {}) as Record<string, unknown>);
    const item = rawCriteria[parsed.index];
    if (!item) {
      throw new NotFoundException('Không tìm thấy tiêu chí nguồn.');
    }
    return mapRawLibraryCriterion(template, item, parsed.index);
  }

  async getFormTemplate(
    user: AuthUser,
    templateId: string,
  ): Promise<RuleSetFormTemplateResponse | null> {
    const template = await this.findVisibleTemplate(user, templateId);
    if (!template) {
      return null;
    }
    const rawForm = extractRawFormTemplate((template.content ?? {}) as Record<string, unknown>);
    return { applicationFormTemplate: rawForm ? structuredClone(rawForm) : null };
  }

  async prepareCopyBundle(
    user: AuthUser,
    criterionIds: string[],
    options: CopyCriteriaOptions,
    session: ClientSession,
  ): Promise<{
    builtCriteria: EmbeddedEvaluationCriterion[];
    formTemplate: Record<string, unknown> | null;
    sourceCriterionIds: string[];
  } | null> {
    if (options.copyFormTemplate && options.sourceVersionId) {
      const template = await this.findVisibleTemplate(user, options.sourceVersionId, session);
      if (!template) {
        return null;
      }
      const content = (template.content ?? {}) as Record<string, unknown>;
      const rawForm = extractRawFormTemplate(content);
      if (!rawForm) {
        throw new BadRequestException(
          'Bộ tiêu chí nguồn chưa có mẫu đơn đã lưu. Hãy bỏ chọn sao chép mẫu đơn và tự thiết kế.',
        );
      }
      const rawCriteria = extractRawCriteria(content);
      if (!rawCriteria.length) {
        throw new NotFoundException('Bộ mẫu tiêu chí chưa có tiêu chí để sao chép.');
      }
      const builtCriteria = await this.bundleCopy.buildCriteriaFromLibraryItems(
        user,
        rawCriteria,
        session,
      );
      return {
        builtCriteria,
        formTemplate: structuredClone(rawForm),
        sourceCriterionIds: rawCriteria.map((_item, idx) =>
          formatLibraryCriterionId(template._id, idx),
        ),
      };
    }

    const parsedIds = criterionIds.map((id) => ({ id, parsed: parseLibraryCriterionId(id) }));
    const hasLibraryIds = parsedIds.some((entry) => entry.parsed !== null);
    if (!hasLibraryIds) {
      return null;
    }
    if (parsedIds.some((entry) => entry.parsed === null)) {
      throw new BadRequestException('Không thể trộn lẫn nguồn sao chép trong cùng một yêu cầu.');
    }

    const templateIds = [...new Set(parsedIds.map((entry) => entry.parsed!.templateId))];
    const templateMap = new Map<string, TemplateLibraryEntity>();
    for (const templateId of templateIds) {
      const template = await this.findVisibleTemplate(user, templateId, session);
      if (!template) {
        throw new NotFoundException('Một hoặc nhiều tiêu chí nguồn không còn khả dụng.');
      }
      templateMap.set(templateId, template);
    }

    const selectedRawItems: Array<Record<string, any>> = [];
    for (const entry of parsedIds) {
      const template = templateMap.get(entry.parsed!.templateId)!;
      const rawCriteria = extractRawCriteria((template.content ?? {}) as Record<string, unknown>);
      const item = rawCriteria[entry.parsed!.index];
      if (!item) {
        throw new NotFoundException('Một hoặc nhiều tiêu chí nguồn không còn tồn tại.');
      }
      selectedRawItems.push(item);
    }

    const builtCriteria = await this.bundleCopy.buildCriteriaFromLibraryItems(
      user,
      selectedRawItems,
      session,
    );
    return {
      builtCriteria,
      formTemplate: null,
      sourceCriterionIds: criterionIds,
    };
  }
}
