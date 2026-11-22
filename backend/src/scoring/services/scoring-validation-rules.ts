import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { CriterionTypeDefinition } from '../criterion-catalog';
import type { CriterionDto } from '../dto/criterion.dto';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';

/** Validate cấu hình điểm theo loại tiêu chí, tách từ scoring.service.ts (không đổi logic). */
export class ScoringValidationRules {
  constructor(private readonly versionModel: Model<ScoringRuleSetVersionDocument>) {}

  validateRulesForDefinition(dto: CriterionDto, definition: CriterionTypeDefinition): void {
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

  normalizeCreditConfigForStorage(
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

  validateGpaConfig(dto: CriterionDto['gpaConfig']): void {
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

  validateCreditConfig(dto: CriterionDto['creditConfig']): void {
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

  validateProfessionalTrainingConfig(dto: CriterionDto['professionalTrainingConfig']): void {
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

  normalizeCriterionForDefinition(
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

  validateScientificPublicationConfig(dto: CriterionDto): void {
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

  validateForeignLanguageConfig(dto: CriterionDto): void {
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

  resolveGpaPerIncrement(dto: NonNullable<CriterionDto['gpaConfig']>): number | undefined {
    const raw =
      (dto as { scorePerIncrement?: number }).scorePerIncrement ??
      (dto as { pointsPerIncrement?: number }).pointsPerIncrement;
    if (raw === undefined || raw === null) {
      return undefined;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  normalizeGpaConfigForStorage(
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

  calculateGpaMaximumScore(dto: NonNullable<CriterionDto['gpaConfig']>): number {
    const perIncrement = this.resolveGpaPerIncrement(dto) ?? 0;
    const steps = Math.round((dto.maximumGpa - dto.minimumGpa) / dto.gpaIncrement);
    return Number((dto.baseScore + steps * perIncrement).toFixed(4));
  }

  async assertCriterionTypeAvailable(
    versionId: string,
    criterionTypeCode: string,
    excludingCriterionId?: string,
  ): Promise<void> {
    const duplicate = await this.versionModel
      .exists({
        _id: versionId,
        criteria: {
          $elemMatch: {
            criterionTypeCode,
            ...(excludingCriterionId ? { _id: { $ne: excludingCriterionId } } : {}),
          },
        },
      })
      .exec();
    if (duplicate) {
      throw new ConflictException('Loại tiêu chí này đã được thêm vào phiên bản hiện tại.');
    }
  }
}
