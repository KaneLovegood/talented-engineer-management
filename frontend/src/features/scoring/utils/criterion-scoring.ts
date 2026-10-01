/**
 * Scoring engine port for client-side preview and simulation.
 * Cross-reference: Must match `backend/src/scoring/criterion-scoring.ts`.
 */

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionScoreBreakdownRow,
  CriterionScoringConfig,
  MatrixAxis,
  ScoringGroup,
  TierRule,
} from '@/features/scoring/types/scoring.types';

export interface ScoringCriterionLike {
  _id?: string;
  id?: string;
  code: string;
  name: string;
  maxScore: unknown;
  weight?: unknown;
  inputSchema: AchievementAttributeField[];
  scoring: CriterionScoringConfig;
}

export interface ApprovedAchievementLike {
  sourceAchievementId?: string | null;
  createdAt?: Date | string;
  achievementSnapshot?: { attributes?: Record<string, unknown> };
}

export interface GroupResult {
  detail: Record<string, unknown>;
  disqualified: boolean;
  matched: boolean;
  score: number;
}

const asNumber = (value: unknown): number => {
  const number = Number((value as { toString?: () => string })?.toString?.() ?? value);
  return Number.isFinite(number) ? number : 0;
};

const normalized = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .toLocaleUpperCase('vi');

/**
 * Giá trị chuẩn của tier "Mục khác" (validation.allowOther).
 * Engine khớp theo prefix (`KHÁC*`) nên tier này chấm mọi câu trả lời tự do `Khác: ...`.
 * "Mục khác" không nằm trong `field.options` nên mọi nơi dựng/sync tiers từ options
 * đều phải gọi `appendOtherTierIfNeeded` để không làm mất dòng điểm này.
 */
export const OTHER_OPTION_VALUE = 'Khác';

export const isOtherOptionValue = (value: unknown): boolean =>
  normalized(value) === normalized(OTHER_OPTION_VALUE);

export function appendOtherTierIfNeeded<T extends { optionValue?: string }>(
  tiers: T[],
  field: { options?: string[]; validation?: { allowOther?: boolean } },
  makeTier: (optionValue: string) => T,
): T[] {
  if (!field.validation?.allowOther) {
    return tiers;
  }
  if ((field.options ?? []).some((opt) => isOtherOptionValue(opt))) {
    return tiers;
  }
  if (tiers.some((t) => t.optionValue !== undefined && isOtherOptionValue(t.optionValue))) {
    return tiers;
  }
  return [...tiers, makeTier(OTHER_OPTION_VALUE)];
}

const inRange = (
  value: number,
  rule: Pick<TierRule, 'max' | 'maxInclusive' | 'min' | 'minInclusive'>,
): boolean =>
  (rule.min === undefined ||
    (rule.minInclusive === false ? value > rule.min : value >= rule.min)) &&
  (rule.max === undefined || (rule.maxInclusive === false ? value < rule.max : value <= rule.max));

const axisMatches = (axis: MatrixAxis, value: unknown): boolean => {
  if (axis.optionValue !== undefined) {
    if (Array.isArray(value)) {
      return value.some((v) => {
        const normOpt = normalized(axis.optionValue);
        const normVal = normalized(v);
        return normOpt === normVal || (normOpt === 'KHÁC' && normVal.startsWith('KHÁC'));
      });
    }
    const normOpt = normalized(axis.optionValue);
    const normVal = normalized(value);
    return normOpt === normVal || (normOpt === 'KHÁC' && normVal.startsWith('KHÁC'));
  }
  return Number.isFinite(Number(value)) && inRange(Number(value), axis);
};

const unmatched = (group: ScoringGroup, detail: Record<string, unknown>): GroupResult => ({
  detail,
  disqualified: group.disqualifyIfUnmatched === true,
  matched: false,
  score: 0,
});

export function evaluateGroup(
  group: ScoringGroup,
  inputSchema: AchievementAttributeField[],
  attributes: Record<string, unknown>,
): GroupResult {
  const field = inputSchema.find((item) => item.key === group.fieldKey);
  const value = field ? attributes[field.key] : undefined;
  if (
    !field ||
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  ) {
    return unmatched(group, { fieldKey: group.fieldKey, recognizedValue: value ?? null });
  }

  if (group.method === 'TIERS') {
    let tier: TierRule | undefined;
    if (field.type === 'number') {
      tier = group.tiers?.find(
        (item) => Number.isFinite(Number(value)) && inRange(Number(value), item),
      );
    } else if (Array.isArray(value)) {
      const matchingTiers = (group.tiers ?? []).filter((item) =>
        value.some((v) => {
          if (item.optionValue === undefined || item.optionValue === null) {
            return false;
          }
          const normOpt = normalized(item.optionValue);
          const normVal = normalized(v);
          return normOpt === normVal || (normOpt === 'KHÁC' && normVal.startsWith('KHÁC'));
        }),
      );
      if (matchingTiers.length > 0) {
        // Multi-select: cộng dồn điểm của mọi phương án được chọn (khớp UI +X đ/option).
        const summedScore = matchingTiers.reduce((total, curr) => total + curr.score, 0);
        return {
          detail: {
            fieldKey: field.key,
            recognizedValue: value,
            matchedTierScores: matchingTiers.map((t) => ({
              optionValue: t.optionValue,
              score: t.score,
            })),
            score: summedScore,
          },
          disqualified: false,
          matched: true,
          score: summedScore,
        };
      }
    } else {
      tier = group.tiers?.find((item) => {
        if (item.optionValue === undefined || item.optionValue === null) {
          return false;
        }
        const normOpt = normalized(item.optionValue);
        const normVal = normalized(value);
        return normOpt === normVal || (normOpt === 'KHÁC' && normVal.startsWith('KHÁC'));
      });
    }

    return tier
      ? {
          detail: { fieldKey: field.key, recognizedValue: value, score: tier.score },
          disqualified: false,
          matched: true,
          score: tier.score,
        }
      : unmatched(group, { fieldKey: field.key, recognizedValue: value });
  }

  if (group.method === 'LINEAR') {
    const rule = group.linear;
    const number = Number(value);
    if (!rule || !Number.isFinite(number) || number < rule.threshold) {
      return unmatched(group, { fieldKey: field.key, recognizedValue: value });
    }
    let calculatedScore =
      rule.baseScore +
      Math.floor((number - rule.threshold) / rule.unitSize + 1e-9) * rule.pointsPerUnit;

    if (
      rule.bonusThreshold !== undefined &&
      Number.isFinite(rule.bonusThreshold) &&
      number >= rule.bonusThreshold &&
      rule.bonusScore !== undefined &&
      Number.isFinite(rule.bonusScore)
    ) {
      calculatedScore += rule.bonusScore;
    }

    const cap =
      rule.cap !== undefined &&
      rule.cap !== null &&
      String(rule.cap).trim() !== '' &&
      !Number.isNaN(Number(rule.cap)) &&
      Number(rule.cap) > 0
        ? Number(rule.cap)
        : undefined;

    const score = Math.min(calculatedScore, cap ?? Number.POSITIVE_INFINITY);
    return {
      detail: { fieldKey: field.key, recognizedValue: value, score },
      disqualified: false,
      matched: true,
      score,
    };
  }

  const secondaryValue = group.secondaryFieldKey ? attributes[group.secondaryFieldKey] : undefined;
  if (
    secondaryValue === undefined ||
    secondaryValue === null ||
    secondaryValue === '' ||
    (Array.isArray(secondaryValue) && secondaryValue.length === 0)
  ) {
    return unmatched(group, {
      fieldKey: field.key,
      recognizedValue: value,
      secondaryFieldKey: group.secondaryFieldKey ?? null,
      secondaryRecognizedValue: secondaryValue ?? null,
    });
  }
  const matchingCells = (group.matrix ?? []).filter(
    (item) => axisMatches(item.row, value) && axisMatches(item.column, secondaryValue),
  );
  const cell =
    matchingCells.length > 0
      ? matchingCells.reduce((best, curr) => (curr.score > best.score ? curr : best))
      : undefined;
  return cell
    ? {
        detail: {
          fieldKey: field.key,
          recognizedValue: value,
          secondaryFieldKey: group.secondaryFieldKey,
          secondaryRecognizedValue: secondaryValue,
          score: cell.score,
        },
        disqualified: false,
        matched: true,
        score: cell.score,
      }
    : unmatched(group, {
        fieldKey: field.key,
        recognizedValue: value,
        secondaryFieldKey: group.secondaryFieldKey ?? null,
        secondaryRecognizedValue: secondaryValue,
      });
}

export function scoreAchievement(
  criterion: ScoringCriterionLike,
  achievement: ApprovedAchievementLike,
  _policy: 'LEGACY' | 'SUBMITTED_ONLY' = (criterion as any).scoringPolicy ?? 'LEGACY',
): {
  details: Array<Record<string, unknown>>;
  disqualified: boolean;
  fellBack: boolean;
  raw: number;
} {
  const results = (criterion.scoring?.groups ?? []).map((group) =>
    evaluateGroup(group, criterion.inputSchema, achievement.achievementSnapshot?.attributes ?? {}),
  );
  if (results.some((result) => result.disqualified)) {
    return {
      details: results.map((result) => result.detail),
      disqualified: true,
      fellBack: false,
      raw: 0,
    };
  }
  const matched = results.filter((result) => result.matched);
  if (!matched.length) {
    return {
      details: results.map((result) => result.detail),
      disqualified: false,
      fellBack: true,
      raw: 0,
    };
  }
  return {
    details: matched.map((result) => result.detail),
    disqualified: false,
    fellBack: false,
    raw: Math.max(
      0,
      Math.min(
        asNumber(criterion.maxScore),
        matched.reduce((total, result) => total + result.score, 0),
      ),
    ),
  };
}

export function scoreCriterion(
  criterion: ScoringCriterionLike,
  achievements: ApprovedAchievementLike[],
  policy: 'LEGACY' | 'SUBMITTED_ONLY' = (criterion as any).scoringPolicy ?? 'LEGACY',
): CriterionScoreBreakdownRow {
  const candidates = achievements.map((achievement) => ({
    achievement,
    ...scoreAchievement(criterion, achievement, policy),
  }));
  const best = candidates.sort(
    (left, right) =>
      right.raw - left.raw ||
      new Date(left.achievement.createdAt ?? 0).getTime() -
        new Date(right.achievement.createdAt ?? 0).getTime(),
  )[0];
  const rawScore = best?.raw ?? 0;
  const weight = asNumber(criterion.weight ?? 1);
  return {
    criterionId: criterion.id ?? criterion._id ?? criterion.code,
    criterionCode: criterion.code,
    criterionName: criterion.name,
    rawScore,
    weight,
    score: Math.round(rawScore * weight * 10_000) / 10_000,
    maxScore: asNumber(criterion.maxScore),
    maxWeightedScore: asNumber(criterion.maxScore) * weight,
    isAutoScored: true,
    fellBack: best?.fellBack ?? true,
    disqualified: best?.disqualified ?? false,
    sourceAchievementId: best?.achievement.sourceAchievementId ?? null,
    details: best?.details ?? [],
  };
}

export function theoreticalMaxScore(
  criterion: Pick<ScoringCriterionLike, 'inputSchema' | 'scoring'>,
): number | null {
  let total = 0;
  for (const group of criterion.scoring?.groups ?? []) {
    if (group.method === 'LINEAR') {
      const linear = group.linear;
      const cap =
        linear?.cap !== undefined &&
        linear?.cap !== null &&
        String(linear.cap).trim() !== '' &&
        !Number.isNaN(Number(linear.cap)) &&
        Number(linear.cap) > 0
          ? Number(linear.cap)
          : undefined;

      if (cap === undefined) {
        const field = criterion.inputSchema.find(
          (item) => item.key.toUpperCase() === group.fieldKey.toUpperCase(),
        );
        if (!linear || field?.validation?.max === undefined || linear.pointsPerUnit <= 0) {
          return null;
        }
        let score =
          linear.baseScore +
          Math.floor((field.validation.max - linear.threshold) / linear.unitSize + 1e-9) *
            linear.pointsPerUnit;
        if (
          linear.bonusThreshold !== undefined &&
          Number.isFinite(linear.bonusThreshold) &&
          field.validation.max >= linear.bonusThreshold &&
          linear.bonusScore !== undefined &&
          Number.isFinite(linear.bonusScore)
        ) {
          score += linear.bonusScore;
        }
        total += score;
      } else {
        total += cap;
      }
    } else if (group.method === 'TIERS') {
      const field = criterion.inputSchema.find(
        (item) => item.key.toUpperCase() === group.fieldKey.toUpperCase(),
      );
      const maxSelect = field?.validation?.maxSelect;
      const isMulti =
        field?.type === 'select' &&
        typeof maxSelect === 'number' &&
        (maxSelect > 1 || maxSelect === 0);
      const scores = (group.tiers ?? []).map((item) => item.score);
      if (!isMulti) {
        total += Math.max(0, ...scores);
      } else if (maxSelect === 0) {
        total += scores.filter((s) => s > 0).reduce((sum, s) => sum + s, 0);
      } else {
        const top = [...scores].sort((a, b) => b - a).slice(0, maxSelect);
        let acc = 0;
        for (const s of top) {
          if (s > 0) {
            acc += s;
          } else {
            break;
          }
        }
        total += acc;
      }
    } else {
      const items = group.matrix ?? [];
      total += Math.max(0, ...items.map((item) => item.score));
    }
  }
  return total;
}
