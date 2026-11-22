import { BadRequestException, ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AchievementAttributeField } from '../../achievements/achievement.types';
import { type CriterionTypeDefinition, findCriterionType } from '../criterion-catalog';
import type { CriterionDto } from '../dto/criterion.dto';
import type { EmbeddedEvaluationCriterion } from '../schemas/scoring-set-version.schema';
import type { ScoringValidationRules } from './scoring-validation-rules';

/** Validate input/schema/định nghĩa (kể cả helper cũ chưa ai gọi), tách từ scoring.service.ts. */
export class ScoringValidationCore {
  constructor(private readonly rules: ScoringValidationRules) {}

  validateRulesForInput(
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

  criterionFields(
    dto: CriterionDto,
    definition?: CriterionTypeDefinition,
    existingIsMandatory = false,
    input: { achievementTypeId: string | null; schema: AchievementAttributeField[] } = {
      achievementTypeId: null,
      schema: [],
    },
  ): Record<string, unknown> {
    const rawGpaConfig = definition?.code === 'GPA' ? dto.gpaConfig! : null;
    const gpaConfig = rawGpaConfig ? this.rules.normalizeGpaConfigForStorage(rawGpaConfig) : null;
    const rawCreditConfig = definition?.code === 'CREDIT_REGULATION' ? dto.creditConfig! : null;
    const creditConfig = rawCreditConfig
      ? this.rules.normalizeCreditConfigForStorage(rawCreditConfig)
      : null;
    const professionalTrainingConfig =
      definition?.code === 'PROFESSIONAL_TRAINING' ? dto.professionalTrainingConfig! : null;
    const maxScore = gpaConfig
      ? this.rules.calculateGpaMaximumScore(gpaConfig)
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

  requireCriterionDefinition(dto: CriterionDto): CriterionTypeDefinition {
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

  resolveDefinitionForUpdate(
    criterion: Pick<EmbeddedEvaluationCriterion, 'criterionTypeCode'>,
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
}
