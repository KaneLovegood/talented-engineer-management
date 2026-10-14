import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ScoringGroup, ScoringMethod, TierRule } from '@/features/scoring/types/scoring.types';
import { appendOtherTierIfNeeded } from '@/features/scoring/utils/criterion-scoring';

export const scoringGroupFieldClass =
  'h-8.5 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-800 focus:ring-1 focus:ring-slate-800/10';

export const METHOD_GUIDES: Record<
  ScoringMethod,
  {
    title: string;
    description: string;
    suggestion: string;
  }
> = {
  TIERS: {
    title: 'Mức điểm cố định',
    description:
      'Gán mức điểm cố định cho từng phương án lựa chọn hoặc từng khoảng giá trị [Từ - Đến].',
    suggestion:
      'Xếp loại (Xuất sắc / Giỏi), cấp giải thưởng (Nhất / Nhì / Ba), khoảng điểm TOEIC / IELTS, điểm rèn luyện.',
  },
  LINEAR: {
    title: 'Mức điểm tăng/giảm',
    description:
      'Điểm cơ bản tại mốc đầu, sau đó mỗi bước tăng/giảm giá trị sẽ tự động cộng/trừ điểm.',
    suggestion:
      'Điểm GPA (ví dụ: từ 3.2, mỗi 0.1 cộng +0.25đ), số tín chỉ tích lũy, số giờ nghiên cứu / tập huấn.',
  },
  MATRIX: {
    title: 'Bảng tra 2 điều kiện',
    description:
      'Kết hợp đồng thời 2 trường thông tin (Hàng × Cột) để tra cứu điểm tại các ô giao nhau.',
    suggestion:
      'Tiêu chí phụ thuộc 2 yếu tố (ví dụ: Cấp giải thưởng × Vai trò, Hạng bài báo Q1-Q4 × Tác giả chính/đồng tác giả).',
  },
};

export type TierMode = 'gte' | 'range' | 'range_inc' | 'lt' | 'lte' | 'gt' | 'all';

export function detectTierMode(tier: TierRule): TierMode {
  if (tier.mode) {
    return tier.mode;
  }
  const hasMin = tier.min !== undefined && Number.isFinite(tier.min);
  const hasMax = tier.max !== undefined && Number.isFinite(tier.max);

  if (hasMin && hasMax) {
    return tier.maxInclusive ? 'range_inc' : 'range';
  }
  if (hasMin && !hasMax) {
    return tier.minInclusive === false ? 'gt' : 'gte';
  }
  if (!hasMin && hasMax) {
    return tier.maxInclusive ? 'lte' : 'lt';
  }
  return 'gte';
}

export function formatTierDescription(tier: TierRule, fieldLabel: string): string {
  const mode = detectTierMode(tier);
  const minVal = tier.min !== undefined && Number.isFinite(tier.min) ? tier.min : '...';
  const maxVal = tier.max !== undefined && Number.isFinite(tier.max) ? tier.max : '...';

  switch (mode) {
    case 'gte':
      return `Đạt từ ${minVal} ${fieldLabel} trở lên`;
    case 'gt':
      return `Đạt lớn hơn ${minVal} ${fieldLabel}`;
    case 'range':
      return `Từ ${minVal} đến dưới ${maxVal} ${fieldLabel}`;
    case 'range_inc':
      return `Từ ${minVal} đến ${maxVal} ${fieldLabel} (lấy cả ${maxVal})`;
    case 'lt':
      return `Dưới ${maxVal} ${fieldLabel}`;
    case 'lte':
      return `Tối đa ${maxVal} ${fieldLabel} trở xuống`;
    case 'all':
      return `Mọi mức ${fieldLabel} (không giới hạn)`;
  }
}

export function buildDefaultTiers(field: AchievementAttributeField): TierRule[] {
  if (field.type === 'select') {
    return appendOtherTierIfNeeded(
      (field.options ?? []).map((opt) => ({ optionValue: opt, score: 1 })),
      field,
      (optionValue) => ({ optionValue, score: 1 }),
    );
  }
  return [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false, score: 1 }];
}

export function buildDefaultGroupForMethod(
  group: ScoringGroup,
  method: ScoringMethod,
  field: AchievementAttributeField,
  firstSecondaryKey: string | null,
): ScoringGroup {
  if (method === 'TIERS') {
    return {
      ...group,
      method: 'TIERS',
      tiers: buildDefaultTiers(field),
      linear: null,
      matrix: undefined,
      secondaryFieldKey: null,
    };
  }
  if (method === 'LINEAR') {
    return {
      ...group,
      method: 'LINEAR',
      linear: {
        threshold: 0,
        baseScore: 1,
        unitSize: 1,
        pointsPerUnit: 1,
        cap: undefined,
        bonusThreshold: undefined,
        bonusScore: undefined,
      },
      tiers: undefined,
      matrix: undefined,
      secondaryFieldKey: null,
    };
  }
  return {
    ...group,
    method: 'MATRIX',
    secondaryFieldKey: firstSecondaryKey,
    matrix: [],
    tiers: undefined,
    linear: null,
  };
}

export function buildCollapsedSummary(
  group: ScoringGroup,
  field: AchievementAttributeField,
  secondaryLabel: string | null,
): string {
  if (group.method === 'LINEAR' && group.linear) {
    const { threshold, baseScore, unitSize, pointsPerUnit, bonusThreshold, bonusScore, cap } =
      group.linear;
    let text = `Từ ${threshold ?? 0}: khởi điểm ${baseScore ?? 0}đ; cứ mỗi +${unitSize ?? 1} thì ${pointsPerUnit && pointsPerUnit >= 0 ? `+${pointsPerUnit}` : (pointsPerUnit ?? 0)}đ.`;
    const hasBonus =
      bonusThreshold !== undefined &&
      bonusThreshold !== null &&
      String(bonusThreshold).trim() !== '' &&
      bonusScore !== undefined &&
      bonusScore !== null &&
      String(bonusScore).trim() !== '' &&
      !Number.isNaN(Number(bonusThreshold)) &&
      !Number.isNaN(Number(bonusScore));
    if (hasBonus) {
      text += ` Đạt ≥ ${bonusThreshold}: +${bonusScore}đ thưởng.`;
    }
    const rawCap =
      cap !== undefined && cap !== null && String(cap).trim() !== '' ? Number(cap) : undefined;
    if (rawCap !== undefined && !Number.isNaN(rawCap) && rawCap > 0) {
      text += ` Tối đa ${rawCap}đ.`;
    }
    return text;
  }
  if (group.method === 'TIERS') {
    const tiers = group.tiers ?? [];
    if (field.type === 'select') {
      const parts = tiers
        .filter((t) => t.optionValue !== undefined)
        .map((t) => `${t.optionValue} (${t.score > 0 ? `+${t.score}` : t.score}đ)`);
      return parts.length > 0 ? parts.join(', ') : 'Chưa thiết lập mức điểm lựa chọn';
    }
    return `${tiers.length} mức điểm thiết lập`;
  }
  if (group.method === 'MATRIX') {
    return `Kết hợp với "${secondaryLabel ?? group.secondaryFieldKey ?? 'chưa chọn'}": ${(group.matrix ?? []).length} ô tra cứu điểm`;
  }
  return 'Chưa cấu hình chi tiết';
}
