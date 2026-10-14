import { createHash } from 'node:crypto';

import { ConflictException, NotFoundException } from '@nestjs/common';
import { type ClientSession, type Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { CriterionDto } from '../dto/criterion.dto';
import type { EvaluationCriterionDocument } from '../schemas/scoring-criteria.schema';
import type { ScoringRuleDocument } from '../schemas/scoring-rule.schema';

/** Snapshot/chuyển giao criteria + rules, tách từ scoring.service.ts (không đổi logic). */
export class CriterionSnapshot {
  constructor(
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    private readonly ruleModel: Model<ScoringRuleDocument>,
  ) {}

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

  async insertRules(criterionId: string, dto: CriterionDto, session: ClientSession): Promise<void> {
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

  async createCriterionSnapshot(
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
}
