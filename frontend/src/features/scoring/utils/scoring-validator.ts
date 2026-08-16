import type {
  CriterionInput,
  RuleValidationIssue,
  ScoringRuleInput,
} from '@/features/scoring/types/scoring.types';

export function validateCriterion(input: CriterionInput): RuleValidationIssue[] {
  const issues: RuleValidationIssue[] = [];
  if (
    !Number.isFinite(input.maxScore) ||
    input.maxScore < 0 ||
    (!Number.isNaN(input.weight) && (!Number.isFinite(input.weight) || input.weight < 0)) ||
    !Number.isFinite(input.fallbackScore) ||
    input.fallbackScore < 0
  ) {
    issues.push({
      ruleIndexes: [],
      type: 'INVALID',
      message:
        'Điểm tối đa và điểm mặc định phải là số không âm; nếu nhập trọng số thì trọng số cũng phải là số không âm.',
    });
  }
  if (input.fallbackScore > input.maxScore) {
    issues.push({
      ruleIndexes: [],
      type: 'INVALID',
      message: 'Điểm mặc định không được vượt điểm tối đa.',
    });
  }
  const numericGroups = new Map<string, Array<{ index: number; rule: ScoringRuleInput }>>();
  const categoryKeys = new Map<string, number>();
  input.rules.forEach((rule, index) => {
    if (!/^[A-Z][A-Z0-9_]*$/.test(rule.metricCode.trim().toUpperCase())) {
      issues.push({
        ruleIndexes: [index],
        type: 'INVALID',
        message: `Dữ liệu đầu vào ở mức ${index + 1} phải bắt đầu bằng chữ và chỉ gồm chữ, số hoặc dấu gạch dưới.`,
      });
    }
    if (
      !Number.isFinite(rule.convertedScore) ||
      rule.convertedScore < 0 ||
      rule.convertedScore > input.maxScore
    ) {
      issues.push({
        ruleIndexes: [index],
        type: 'INVALID',
        message: `Điểm dòng ${index + 1} phải từ 0 đến ${input.maxScore}.`,
      });
    }
    if (rule.ruleType === 'NUMERIC_RANGE') {
      if (
        rule.minValue === undefined ||
        rule.maxValue === undefined ||
        !Number.isFinite(rule.minValue) ||
        !Number.isFinite(rule.maxValue) ||
        rule.minValue >= rule.maxValue
      ) {
        issues.push({
          ruleIndexes: [index],
          type: 'INVALID',
          message: `Cận dưới dòng ${index + 1} phải nhỏ hơn cận trên.`,
        });
      }
      const key = rule.metricCode.trim().toUpperCase();
      const group = numericGroups.get(key) ?? [];
      group.push({ index, rule });
      numericGroups.set(key, group);
    } else {
      if (!rule.categoryValue?.trim()) {
        issues.push({
          ruleIndexes: [index],
          type: 'INVALID',
          message: `Vui lòng nhập giá trị khớp ở dòng ${index + 1}.`,
        });
      }
      const key = `${rule.ruleType}:${rule.metricCode.trim().toUpperCase()}:${rule.categoryValue?.trim().toUpperCase()}`;
      const previous = categoryKeys.get(key);
      if (previous !== undefined) {
        issues.push({
          ruleIndexes: [previous, index],
          type: 'DUPLICATE',
          message: `Giá trị dòng ${previous + 1} và ${index + 1} bị trùng.`,
        });
      } else {
        categoryKeys.set(key, index);
      }
    }
  });
  numericGroups.forEach((group) => {
    const sorted = [...group].sort((a, b) => (a.rule.minValue ?? 0) - (b.rule.minValue ?? 0));
    for (let index = 0; index < sorted.length - 1; index += 1) {
      const current = sorted[index];
      const next = sorted[index + 1];
      if (current.rule.maxValue === undefined || next.rule.minValue === undefined) {
        continue;
      }
      const same = current.rule.maxValue === next.rule.minValue;
      const overlap =
        current.rule.maxValue > next.rule.minValue ||
        (same && current.rule.maxInclusive && next.rule.minInclusive);
      const gap =
        current.rule.maxValue < next.rule.minValue ||
        (same && !current.rule.maxInclusive && !next.rule.minInclusive);
      if (overlap) {
        issues.push({
          ruleIndexes: [current.index, next.index],
          type: 'OVERLAP',
          message: `Khoảng dòng ${current.index + 1} và ${next.index + 1} bị chồng lấn.`,
        });
      } else if (gap) {
        issues.push({
          ruleIndexes: [current.index, next.index],
          type: 'GAP',
          message: `Có khoảng trống giữa dòng ${current.index + 1} và ${next.index + 1}.`,
        });
      }
    }
  });
  return issues;
}
