import { BadRequestException, Injectable } from '@nestjs/common';

import type { AchievementAttributeField } from '../achievements/achievement.types';
import { CriterionDto } from './dto/criterion.dto';
import type { MatrixAxisDto, ScoringGroupDto, TierRuleDto } from './dto/scoring-group.dto';

export interface RuleValidationIssue {
  ruleIndexes: number[];
  type: 'DUPLICATE' | 'INVALID' | 'OVERLAP';
  message: string;
}

@Injectable()
export class ScoringValidatorService {
  validateCriterion(criterion: CriterionDto): void {
    const issues = this.findIssues(criterion);
    if (issues.length) {
      throw new BadRequestException({ message: 'Bộ quy tắc chưa hợp lệ.', issues });
    }
  }

  findIssues(criterion: CriterionDto): RuleValidationIssue[] {
    const issues: RuleValidationIssue[] = [];
    if (!criterion.inputDefinition || !criterion.scoring) {
      return issues;
    }
    const fields = new Map(
      criterion.inputDefinition.fields.map((field) => [field.key.trim().toUpperCase(), field]),
    );
    const groupIds = new Set<string>();
    criterion.scoring.groups.forEach((group, index) => {
      if (groupIds.has(group.id)) {
        this.invalid(issues, [index], 'Mã nhóm chấm điểm bị trùng.');
      }
      groupIds.add(group.id);
      const field = fields.get(group.fieldKey.toUpperCase());
      if (!field) {
        return this.invalid(issues, [index], 'Trường chấm điểm không tồn tại trong form.');
      }
      if (!['number', 'select'].includes(field.type)) {
        return this.invalid(issues, [index], 'Chỉ trường số hoặc lựa chọn mới được chấm điểm.');
      }
      if (group.method === 'TIERS') {
        this.validateTiers(issues, index, group, field as AchievementAttributeField);
      }
      if (group.method === 'LINEAR') {
        this.validateLinear(issues, index, group, field as AchievementAttributeField);
      }
      if (group.method === 'MATRIX') {
        this.validateMatrix(issues, index, group, field as AchievementAttributeField, fields);
      }
    });
    return issues;
  }

  private validateTiers(
    issues: RuleValidationIssue[],
    index: number,
    group: ScoringGroupDto,
    field: AchievementAttributeField,
  ): void {
    if (!group.tiers?.length) {
      return this.invalid(issues, [index], 'Nhóm bậc thang cần ít nhất một dòng.');
    }
    if (field.type === 'number') {
      if (
        group.tiers.some(
          (tier) =>
            (tier.optionValue !== undefined && tier.optionValue !== null) || !this.validRange(tier),
        )
      ) {
        this.invalid(issues, [index], 'Bậc thang số cần khoảng hợp lệ.');
      }
      this.findRangeOverlaps(issues, index, group.tiers);
      return;
    }
    const seen = new Set<string>();
    for (const tier of group.tiers) {
      const option = tier.optionValue?.trim();
      if (
        !option ||
        !field.options?.some(
          (value) => value.trim().toLocaleUpperCase('vi') === option.toLocaleUpperCase('vi'),
        )
      ) {
        this.invalid(issues, [index], 'Giá trị lựa chọn không thuộc trường form.');
      } else if (seen.has(option.toLocaleUpperCase('vi'))) {
        this.invalid(issues, [index], 'Giá trị lựa chọn bị trùng.');
      } else {
        seen.add(option.toLocaleUpperCase('vi'));
      }
    }
  }

  private validateLinear(
    issues: RuleValidationIssue[],
    index: number,
    group: ScoringGroupDto,
    field: AchievementAttributeField,
  ): void {
    const rule = group.linear;
    const cap =
      rule?.cap !== undefined &&
      rule?.cap !== null &&
      String(rule.cap).trim() !== '' &&
      !Number.isNaN(Number(rule.cap)) &&
      Number(rule.cap) > 0
        ? Number(rule.cap)
        : undefined;
    if (
      field.type !== 'number' ||
      !rule ||
      rule.unitSize <= 0 ||
      (cap !== undefined && cap < rule.baseScore)
    ) {
      this.invalid(
        issues,
        [index],
        'Tuyến tính cần trường số, bước dương và trần không nhỏ hơn điểm mốc.',
      );
    }
  }

  private validateMatrix(
    issues: RuleValidationIssue[],
    index: number,
    group: ScoringGroupDto,
    field: AchievementAttributeField,
    fields: Map<string, AchievementAttributeField>,
  ): void {
    const second = group.secondaryFieldKey
      ? fields.get(group.secondaryFieldKey.toUpperCase())
      : undefined;
    if (
      !second ||
      second.key === field.key ||
      !['number', 'select'].includes(second.type) ||
      !group.matrix?.length
    ) {
      return this.invalid(
        issues,
        [index],
        'Ma trận cần hai trường số/lựa chọn khác nhau và ít nhất một ô.',
      );
    }
    const cells = new Set<string>();
    for (const cell of group.matrix) {
      if (!this.validAxis(cell.row, field) || !this.validAxis(cell.column, second)) {
        this.invalid(issues, [index], 'Trục ma trận không khớp trường form.');
      }
      const key = JSON.stringify([cell.row, cell.column]);
      if (cells.has(key)) {
        this.invalid(issues, [index], 'Ô ma trận bị trùng.');
      }
      cells.add(key);
    }
  }

  private validAxis(axis: MatrixAxisDto, field: AchievementAttributeField): boolean {
    if (field.type === 'select') {
      return Boolean(
        axis.optionValue &&
        field.options?.some(
          (option) =>
            option.trim().toLocaleUpperCase('vi') ===
            axis.optionValue?.trim().toLocaleUpperCase('vi'),
        ),
      );
    }
    // Trục số: ít nhất một mốc (min hoặc max) phải được định nghĩa, không được để cả hai null.
    const min = axis.min === undefined || axis.min === null ? undefined : Number(axis.min);
    const max = axis.max === undefined || axis.max === null ? undefined : Number(axis.max);
    if (min === undefined && max === undefined) {
      return false;
    }
    if (min !== undefined && max !== undefined) {
      return (
        Number.isFinite(min) &&
        Number.isFinite(max) &&
        (min < max || (min === max && axis.minInclusive !== false && axis.maxInclusive !== false))
      );
    }
    return Number.isFinite(min ?? max);
  }

  private validRange(
    rule: Pick<TierRuleDto, 'min' | 'max' | 'minInclusive' | 'maxInclusive'>,
  ): boolean {
    return (
      rule.min === undefined ||
      rule.min === null ||
      rule.max === undefined ||
      rule.max === null ||
      rule.min < rule.max ||
      (rule.min === rule.max && rule.minInclusive !== false && rule.maxInclusive !== false)
    );
  }

  private findRangeOverlaps(
    issues: RuleValidationIssue[],
    index: number,
    tiers: TierRuleDto[],
  ): void {
    const sorted = [...tiers].sort(
      (left, right) =>
        (left.min ?? Number.NEGATIVE_INFINITY) - (right.min ?? Number.NEGATIVE_INFINITY),
    );
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const [left, right] = [sorted[i], sorted[i + 1]];
      if (
        left.max === undefined ||
        left.max === null ||
        right.min === undefined ||
        right.min === null
      ) {
        continue;
      }
      if (
        left.max > right.min ||
        (left.max === right.min && left.maxInclusive !== false && right.minInclusive !== false)
      ) {
        this.invalid(issues, [index], 'Các khoảng trong nhóm bị chồng lấn.');
      }
    }
  }

  private invalid(issues: RuleValidationIssue[], ruleIndexes: number[], message: string): void {
    issues.push({ ruleIndexes, type: 'INVALID', message });
  }
}
