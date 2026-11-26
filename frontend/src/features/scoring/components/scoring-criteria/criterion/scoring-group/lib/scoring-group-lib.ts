import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ScoringGroup, ScoringMethod, TierRule } from '@/features/scoring/types/scoring.types';
import { appendOtherTierIfNeeded } from '@/features/scoring/utils/criterion-scoring';

export const scoringGroupFieldClass =
  'border-line/80 bg-surface text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-8.5 w-full rounded-md border px-2.5 text-xs outline-none transition focus:ring-1';

export interface ScoringMethodExample {
  condition: string;
  result: string;
}

export interface ScoringMethodGuide {
  title: string;
  description: string;
  examples: ScoringMethodExample[];
  suggestion: string;
}

export const METHOD_GUIDES: Record<ScoringMethod, ScoringMethodGuide> = {
  TIERS: {
    title: 'Mức điểm cố định',
    description:
      'Đạt đúng phương án hoặc rơi vào khoảng giá trị nào thì nhận đúng số điểm đã quy định cho mức đó.',
    examples: [
      { condition: 'Giải Nhất / Nhì / Ba', result: '10đ / 7đ / 5đ' },
      { condition: 'IELTS từ 6.5 đến dưới 7.5', result: '8đ' },
    ],
    suggestion:
      'Dùng khi điểm được chia sẵn theo từng hạng rõ ràng như giải thưởng, xếp loại học lực, chứng chỉ TOEIC / IELTS, điểm rèn luyện.',
  },
  LINEAR: {
    title: 'Mức điểm tăng/giảm theo bước',
    description:
      'Tính điểm khởi đầu từ một mốc tối thiểu, sau đó cứ tăng thêm mỗi bước đều sẽ tự động cộng (hoặc trừ) thêm điểm.',
    examples: [
      { condition: 'GPA đạt 3.2 (mốc đầu)', result: '5đ' },
      { condition: 'Cứ tăng thêm +0.1 GPA', result: '+0.5đ (3.4 → 6đ)' },
    ],
    suggestion:
      'Dùng cho chỉ số tăng liên tục mà không cần chia nhiều khoảng: điểm GPA, số tín chỉ tích lũy, số bài báo, số giờ nghiên cứu.',
  },
  MATRIX: {
    title: 'Bảng tra 2 điều kiện kết hợp',
    description:
      'Xét đồng thời 2 quy tắc như bảng hàng × cột; ô giao nhau giữa 2 điều kiện là số điểm sinh viên nhận được.',
    examples: [
      { condition: 'Giải Quốc gia + Cá nhân', result: '10đ' },
      { condition: 'Giải Quốc gia + Đồng đội', result: '7đ' },
    ],
    suggestion:
      'Dùng khi điểm phụ thuộc cùng lúc 2 yếu tố: Cấp giải × Vai trò tham gia, hoặc Hạng bài báo (Q1–Q4) × Vị trí tác giả.',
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
  const minVal = tier.min !== undefined && Number.isFinite(tier.min) ? tier.min : 0;
  const maxVal = tier.max !== undefined && Number.isFinite(tier.max) ? tier.max : 0;

  switch (mode) {
    case 'gte':
      return `Khi "${fieldLabel}" từ ${minVal} trở lên`;
    case 'gt':
      return `Khi "${fieldLabel}" lớn hơn ${minVal}`;
    case 'range':
      return `Khi "${fieldLabel}" từ ${minVal} đến dưới ${maxVal}`;
    case 'range_inc':
      return `Khi "${fieldLabel}" từ ${minVal} đến đúng ${maxVal}`;
    case 'lt':
      return `Khi "${fieldLabel}" nhỏ hơn ${maxVal}`;
    case 'lte':
      return `Khi "${fieldLabel}" từ ${maxVal} trở xuống`;
    case 'all':
      return `Áp dụng cho mọi giá trị của "${fieldLabel}"`;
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
