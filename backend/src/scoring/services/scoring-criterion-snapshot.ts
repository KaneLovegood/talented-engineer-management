import { createHash } from 'node:crypto';

import { ConflictException, NotFoundException } from '@nestjs/common';
import { type ClientSession, type Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { CriterionDto } from '../dto/criterion.dto';
import type {
  EmbeddedEvaluationCriterion,
  EmbeddedScoringRule,
  ScoringRuleSetVersionDocument,
} from '../schemas/scoring-set-version.schema';

/** Snapshot/chuyển giao criteria + rules nhúng trong version, tách từ scoring.service.ts. */
export class CriterionSnapshot {
  constructor(private readonly versionModel: Model<ScoringRuleSetVersionDocument>) {}

  resolveSystemCriteria(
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

  systemCriterionDescription(item: {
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

  buildEmbeddedRules(dto: CriterionDto): EmbeddedScoringRule[] {
    const now = new Date();
    return dto.rules.map((rule) => ({
      _id: uuidv7(),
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
      createdAt: now,
    }));
  }

  private cloneRules(rules: Array<Record<string, any>>): EmbeddedScoringRule[] {
    const now = new Date();
    return [...rules]
      .sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime())
      .map((rule) => ({
        _id: uuidv7(),
        ruleType: rule.ruleType,
        metricCode: rule.metricCode,
        minValue: rule.minValue ?? null,
        minInclusive: rule.minInclusive ?? null,
        maxValue: rule.maxValue ?? null,
        maxInclusive: rule.maxInclusive ?? null,
        categoryValue: rule.categoryValue ?? null,
        convertedScore: rule.convertedScore,
        createdAt: rule.createdAt ? new Date(rule.createdAt) : now,
      }));
  }

  async buildCriterionSnapshot(
    sourceCriterion: Record<string, any>,
    session: ClientSession,
  ): Promise<EmbeddedEvaluationCriterion> {
    let sourceRules: Array<Record<string, any>> = Array.isArray(sourceCriterion.rules)
      ? sourceCriterion.rules
      : [];
    if (sourceCriterion.rulesSourceCriterionId) {
      const sourceVersion = await this.versionModel
        .findOne({ 'criteria._id': sourceCriterion.rulesSourceCriterionId })
        .select({ criteria: 1 })
        .session(session)
        .lean()
        .exec();
      const ownerCriterion = sourceVersion?.criteria?.find(
        (item) => item._id === sourceCriterion.rulesSourceCriterionId,
      );
      sourceRules = ownerCriterion?.rules ?? [];
    }

    if (sourceCriterion.rulesContentHash && sourceRules.length === 0) {
      throw new ConflictException(
        `Tiêu chí ${sourceCriterion.name ?? sourceCriterion.code} đã mất dữ liệu quy tắc nguồn. Vui lòng cấu hình và lưu lại tiêu chí trước khi sao chép.`,
      );
    }

    const now = new Date();
    const criterionId = uuidv7();
    const clonedRules = this.cloneRules(sourceRules);
    const rulesContentHash =
      sourceCriterion.rulesContentHash ?? this.computeRulesContentHash(clonedRules);

    return {
      _id: criterionId,
      code: sourceCriterion.code,
      categoryCode: sourceCriterion.categoryCode ?? null,
      criterionTypeCode: sourceCriterion.criterionTypeCode ?? null,
      achievementTypeId: sourceCriterion.achievementTypeId ?? null,
      inputSchema: sourceCriterion.inputSchema ? structuredClone(sourceCriterion.inputSchema) : [],
      scoring: sourceCriterion.scoring ? structuredClone(sourceCriterion.scoring) : { groups: [] },
      formLayout: sourceCriterion.formLayout ? structuredClone(sourceCriterion.formLayout) : null,
      templateCode: sourceCriterion.templateCode ?? null,
      name: sourceCriterion.name,
      description: sourceCriterion.description ?? '',
      maxScore: sourceCriterion.maxScore,
      weight: sourceCriterion.weight,
      isMandatory: sourceCriterion.isMandatory ?? false,
      allowMultipleEvidence: sourceCriterion.allowMultipleEvidence ?? false,
      gpaConfig: sourceCriterion.gpaConfig ? structuredClone(sourceCriterion.gpaConfig) : null,
      creditConfig: sourceCriterion.creditConfig
        ? structuredClone(sourceCriterion.creditConfig)
        : null,
      professionalTrainingConfig: sourceCriterion.professionalTrainingConfig
        ? structuredClone(sourceCriterion.professionalTrainingConfig)
        : null,
      rulesContentHash,
      rulesSourceCriterionId: null,
      rules: clonedRules,
      createdAt: now,
      updatedAt: now,
    };
  }

  async createCriterionSnapshot(
    sourceCriterion: Record<string, any>,
    targetVersionId: string,
    session: ClientSession,
  ): Promise<string> {
    const snapshot = await this.buildCriterionSnapshot(sourceCriterion, session);
    await this.versionModel.updateOne(
      { _id: targetVersionId },
      { $push: { criteria: snapshot } },
      { session },
    );
    return snapshot._id;
  }

  computeRulesContentHash(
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

  async deleteCriteriaWithOwnershipTransfer(
    criterionIds: string[],
    session: ClientSession,
  ): Promise<void> {
    if (!criterionIds.length) {
      return;
    }
    const ownerVersions = await this.versionModel
      .find({ 'criteria._id': { $in: criterionIds } })
      .select({ _id: 1, criteria: 1 })
      .session(session)
      .lean()
      .exec();
    const criteriaById = new Map<string, EmbeddedEvaluationCriterion>();
    for (const version of ownerVersions) {
      for (const criterion of version.criteria ?? []) {
        criteriaById.set(criterion._id, criterion);
      }
    }

    for (const id of criterionIds) {
      const criterion = criteriaById.get(id);
      if (!criterion) {
        continue;
      }

      const isOwner = !criterion.rulesSourceCriterionId;
      if (isOwner) {
        const dependentVersion = await this.versionModel
          .findOne({
            criteria: {
              $elemMatch: {
                rulesSourceCriterionId: id,
                _id: { $nin: criterionIds },
              },
            },
          })
          .select({ _id: 1, criteria: 1 })
          .session(session)
          .lean()
          .exec();
        const dependent = dependentVersion?.criteria?.find(
          (item) => item.rulesSourceCriterionId === id && !criterionIds.includes(item._id),
        );
        if (dependent && dependentVersion) {
          const transferredRules = this.cloneRules(criterion.rules ?? []);
          await this.versionModel.updateOne(
            { _id: dependentVersion._id, 'criteria._id': dependent._id },
            {
              $set: {
                'criteria.$.rules': transferredRules,
                'criteria.$.rulesSourceCriterionId': null,
              },
            },
            { session },
          );
          await this.versionModel.updateMany(
            { 'criteria.rulesSourceCriterionId': id },
            { $set: { 'criteria.$[dep].rulesSourceCriterionId': dependent._id } },
            {
              arrayFilters: [
                {
                  'dep.rulesSourceCriterionId': id,
                  'dep._id': { $nin: [...criterionIds, dependent._id] },
                },
              ],
              session,
            },
          );
        }
      }
    }

    await this.versionModel.updateMany(
      { 'criteria._id': { $in: criterionIds } },
      { $pull: { criteria: { _id: { $in: criterionIds } } } },
      { session },
    );
  }
}
