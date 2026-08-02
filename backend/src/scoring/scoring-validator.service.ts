import { BadRequestException, Injectable } from '@nestjs/common';

import { CriterionDto } from './dto/criterion.dto';
import { ScoringRuleDto } from './dto/scoring-rule.dto';

export interface RuleValidationIssue {
  ruleIndexes: number[];
  type: 'DUPLICATE' | 'GAP' | 'INVALID' | 'OVERLAP';
  message: string;
}

@Injectable()
export class ScoringValidatorService {
  validateCriterion(criterion: CriterionDto): void {
    const issues = this.findIssues(criterion);
    if (issues.length > 0) {
      throw new BadRequestException({
        message: 'Bộ quy tắc chưa hợp lệ.',
        issues,
      });
    }
  }

  findIssues(criterion: CriterionDto): RuleValidationIssue[] {
    const issues: RuleValidationIssue[] = [];
    if (criterion.fallbackScore > criterion.maxScore) {
      issues.push({
        ruleIndexes: [],
        type: 'INVALID',
        message: 'Điểm mặc định không được vượt quá điểm tối đa.',
      });
    }

    criterion.rules.forEach((rule, index) => {
      if (rule.convertedScore > criterion.maxScore) {
        issues.push({
          ruleIndexes: [index],
          type: 'INVALID',
          message: `Điểm quy đổi ở dòng ${index + 1} vượt quá điểm tối đa.`,
        });
      }
      if (
        rule.ruleType === 'NUMERIC_RANGE' &&
        (rule.minValue === undefined ||
          rule.maxValue === undefined ||
          rule.minInclusive === undefined ||
          rule.maxInclusive === undefined ||
          rule.minValue >= rule.maxValue)
      ) {
        issues.push({
          ruleIndexes: [index],
          type: 'INVALID',
          message: `Khoảng số ở dòng ${index + 1} phải có cận dưới nhỏ hơn cận trên.`,
        });
      }
      if (
        rule.ruleType !== 'NUMERIC_RANGE' &&
        !rule.categoryValue?.trim()
      ) {
        issues.push({
          ruleIndexes: [index],
          type: 'INVALID',
          message: `Vui lòng nhập giá trị khớp ở dòng ${index + 1}.`,
        });
      }
    });

    const numericGroups = new Map<string, Array<{ index: number; rule: ScoringRuleDto }>>();
    const categoryKeys = new Map<string, number>();
    criterion.rules.forEach((rule, index) => {
      if (rule.ruleType === 'NUMERIC_RANGE') {
        const key = rule.metricCode.trim().toUpperCase();
        const group = numericGroups.get(key) ?? [];
        group.push({ index, rule });
        numericGroups.set(key, group);
        return;
      }
      const key = [
        rule.ruleType,
        rule.metricCode.trim().toUpperCase(),
        rule.categoryValue?.trim().toLocaleUpperCase('vi') ?? '',
      ].join(':');
      const duplicateIndex = categoryKeys.get(key);
      if (duplicateIndex !== undefined) {
        issues.push({
          ruleIndexes: [duplicateIndex, index],
          type: 'DUPLICATE',
          message: `Giá trị ở dòng ${duplicateIndex + 1} và ${index + 1} bị trùng.`,
        });
      } else {
        categoryKeys.set(key, index);
      }
    });

    for (const group of numericGroups.values()) {
      const sorted = [...group].sort(
        (left, right) => (left.rule.minValue ?? 0) - (right.rule.minValue ?? 0),
      );
      for (let index = 0; index < sorted.length - 1; index += 1) {
        const current = sorted[index];
        const next = sorted[index + 1];
        if (
          current.rule.maxValue === undefined ||
          next.rule.minValue === undefined
        ) {
          continue;
        }
        const sameBoundary = current.rule.maxValue === next.rule.minValue;
        const overlaps =
          current.rule.maxValue > next.rule.minValue ||
          (sameBoundary && current.rule.maxInclusive && next.rule.minInclusive);
        const hasGap =
          current.rule.maxValue < next.rule.minValue ||
          (sameBoundary && !current.rule.maxInclusive && !next.rule.minInclusive);
        if (overlaps) {
          issues.push({
            ruleIndexes: [current.index, next.index],
            type: 'OVERLAP',
            message: `Khoảng ở dòng ${current.index + 1} và ${next.index + 1} bị chồng lấn.`,
          });
        } else if (hasGap) {
          issues.push({
            ruleIndexes: [current.index, next.index],
            type: 'GAP',
            message: `Có khoảng trống giữa dòng ${current.index + 1} và ${next.index + 1}.`,
          });
        }
      }
    }
    return issues;
  }
}
