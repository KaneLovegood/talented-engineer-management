import { NotFoundException } from '@nestjs/common';
import { type ClientSession, type Connection, type Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AchievementAttributeField } from '../../achievements/achievement.types';
import type { AuthUser } from '../../auth/auth.types';
import { type FacultyDocument, flattenFacultyMajors } from '../../programs/schemas/faculty.schema';
import {
  type TemplateLibraryDocument,
  TemplateLibraryEntity,
} from '../../template-library/schemas/template-library.schema';
import type { CriterionDto } from '../dto/criterion.dto';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type {
  EmbeddedEvaluationCriterion,
  ScoringRuleSetVersionDocument,
} from '../schemas/scoring-set-version.schema';
import type { CriterionInput } from './scoring-criterion-input';
import type { CriterionSnapshot } from './scoring-criterion-snapshot';
import type { ScoringReusableScope } from './scoring-reusable-scope';

export interface PreparedBundleCopy {
  applicationFormTemplate: Record<string, unknown> | null;
  criteria: EmbeddedEvaluationCriterion[];
}

/**
 * Chuẩn bị bản sao trọn bộ (tiêu chí + mẫu đơn đi kèm) khi tạo mới ScoringRuleSet
 * từ một bộ tiêu chí có sẵn hoặc từ Thư viện mẫu (/dashboard/templates).
 */
export class RuleSetBundleCopy {
  constructor(
    private readonly connection: Connection,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly facultyModel: Model<FacultyDocument>,
    private readonly reusableScope: ScoringReusableScope,
    private readonly snapshot: CriterionSnapshot,
    private readonly criterionInput: CriterionInput,
  ) {}

  async prepareFromRuleSet(
    user: AuthUser,
    sourceRuleSetId: string,
    session: ClientSession,
  ): Promise<PreparedBundleCopy> {
    const source: ScoringRuleSetDocument = await this.reusableScope.requireReusableSource(
      user,
      sourceRuleSetId,
    );
    const versions = await this.versionModel
      .find({ scoringRuleSetId: source._id, status: { $ne: 'ARCHIVED' } })
      .sort({ versionNumber: -1 })
      .session(session)
      .lean()
      .exec();
    const chosen = versions.find((v) => v.status === 'PUBLISHED') ?? versions[0];
    if (!chosen) {
      throw new NotFoundException('Bộ tiêu chí nguồn chưa có phiên bản để sao chép.');
    }
    await this.reusableScope.requireReusableSourceVersion(user, chosen._id);

    const criteria: EmbeddedEvaluationCriterion[] = [];
    for (const item of chosen.criteria ?? []) {
      criteria.push(await this.snapshot.buildCriterionSnapshot(item, session));
    }
    const rawForm = chosen.applicationFormTemplate ?? source.applicationFormTemplate ?? null;
    return {
      applicationFormTemplate: rawForm
        ? (structuredClone(rawForm) as Record<string, unknown>)
        : null,
      criteria,
    };
  }

  async prepareFromLibraryTemplate(
    user: AuthUser,
    libraryTemplateId: string,
    session: ClientSession,
  ): Promise<PreparedBundleCopy> {
    const templateModel = this.connection.model<TemplateLibraryDocument>(
      TemplateLibraryEntity.name,
    );
    const visibleFilter = await this.libraryVisibilityFilter(user, session);
    const template = await templateModel
      .findOne({
        _id: libraryTemplateId,
        isActive: true,
        templateType: 'CRITERIA',
        ...visibleFilter,
      })
      .session(session)
      .lean()
      .exec();
    if (!template) {
      throw new NotFoundException('Không tìm thấy bộ mẫu tiêu chí trong phạm vi của bạn.');
    }

    const content = (template.content ?? {}) as Record<string, unknown>;
    const rawCriteria = Array.isArray(content.criteria)
      ? (content.criteria as Array<Record<string, any>>)
      : [];
    const criteria = await this.buildLibraryCriteria(user, rawCriteria, session);

    const rawForm =
      content.applicationFormTemplate && typeof content.applicationFormTemplate === 'object'
        ? content.applicationFormTemplate
        : Array.isArray(content.blocks)
          ? { blocks: content.blocks }
          : null;

    return {
      applicationFormTemplate: rawForm
        ? (structuredClone(rawForm) as Record<string, unknown>)
        : null,
      criteria,
    };
  }

  private async buildLibraryCriteria(
    user: AuthUser,
    rawCriteria: Array<Record<string, any>>,
    session: ClientSession,
  ): Promise<EmbeddedEvaluationCriterion[]> {
    const usedCodes = new Set<string>();
    const result: EmbeddedEvaluationCriterion[] = [];
    const now = new Date();

    for (const item of rawCriteria) {
      const rawCode = String(item.code ?? '').trim();
      const code = !rawCode || usedCodes.has(rawCode.toUpperCase()) ? uuidv7() : rawCode;
      usedCodes.add(code.toUpperCase());

      const rawFields = Array.isArray(item.inputSchema)
        ? (item.inputSchema as AchievementAttributeField[])
        : Array.isArray(item.inputDefinition?.fields)
          ? (item.inputDefinition.fields as AchievementAttributeField[])
          : [];
      const name = String(item.name ?? '').trim() || 'Tiêu chí đánh giá';
      const description = String(item.description ?? '').trim();
      const allowMultipleEvidence = Boolean(
        item.allowMultipleEvidence ?? item.inputDefinition?.allowMultipleEvidence,
      );

      let achievementTypeId: string | null = null;
      let inputSchema: AchievementAttributeField[] = [];
      if (rawFields.length > 0) {
        const resolved = await this.criterionInput.resolveLocalCriterionInput(
          user,
          {
            name,
            description: description || name,
            maxScore: Number(item.maxScore ?? 0),
            weight: Number(item.weight ?? 1),
            inputDefinition: { fields: rawFields, allowMultipleEvidence },
            scoring: item.scoring ?? { groups: [] },
            rules: [],
          } as CriterionDto,
          session,
        );
        achievementTypeId = resolved.achievementTypeId;
        inputSchema = resolved.schema;
      }

      result.push({
        _id: uuidv7(),
        code,
        categoryCode: item.categoryCode ? String(item.categoryCode).trim().toUpperCase() : null,
        criterionTypeCode: item.criterionTypeCode
          ? String(item.criterionTypeCode).trim().toUpperCase()
          : null,
        achievementTypeId,
        inputSchema,
        scoring: item.scoring ? structuredClone(item.scoring) : { groups: [] },
        formLayout: item.formLayout ? structuredClone(item.formLayout) : null,
        templateCode: item.templateCode ? String(item.templateCode).trim().toUpperCase() : null,
        name,
        description,
        maxScore: Types.Decimal128.fromString(String(Number(item.maxScore ?? 0))),
        weight: Types.Decimal128.fromString(String(Number(item.weight ?? 1))),
        isMandatory: Boolean(item.isMandatory),
        allowMultipleEvidence,
        gpaConfig: item.gpaConfig ? structuredClone(item.gpaConfig) : null,
        creditConfig: item.creditConfig ? structuredClone(item.creditConfig) : null,
        professionalTrainingConfig: item.professionalTrainingConfig
          ? structuredClone(item.professionalTrainingConfig)
          : null,
        rulesContentHash: null,
        rulesSourceCriterionId: null,
        rules: [],
        createdAt: now,
        updatedAt: now,
      });
    }
    return result;
  }

  private async libraryVisibilityFilter(
    user: AuthUser,
    session: ClientSession,
  ): Promise<Record<string, unknown>> {
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return {};
    }
    let childFacultyCodes: string[] = [];
    if (user.majorCodes.length) {
      const normalizedMajorCodes = new Set(user.majorCodes.map((c) => c.trim().toUpperCase()));
      const matchingFaculties = await this.facultyModel
        .find({ 'majors.code': { $in: [...normalizedMajorCodes] } })
        .select({ code: 1, majors: 1 })
        .session(session)
        .lean()
        .exec();
      childFacultyCodes = [
        ...new Set(
          flattenFacultyMajors(matchingFaculties)
            .filter((major) => normalizedMajorCodes.has(major.code))
            .map((major) => major.facultyCode),
        ),
      ];
    }
    const facultyCodes = [...new Set([...user.facultyCodes, ...childFacultyCodes])];
    return {
      $or: [
        { publicationScope: 'SCHOOL_WIDE' },
        ...(facultyCodes.length
          ? [{ publicationScope: 'DEPARTMENT', facultyCode: { $in: facultyCodes } }]
          : []),
        ...(user.majorCodes.length
          ? [{ publicationScope: 'SECTOR', majorCode: { $in: user.majorCodes } }]
          : []),
      ],
    };
  }
}
