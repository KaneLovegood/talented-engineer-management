import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';

export function getScoringRuleSummary(
  group: ScoringGroup,
  field: AchievementAttributeField,
  allFields?: AchievementAttributeField[],
): string {
  if (group.method === 'LINEAR' && group.linear) {
    const { threshold, baseScore, unitSize, pointsPerUnit, bonusThreshold, bonusScore, cap } =
      group.linear;
    let text = `Từ ${threshold ?? 0}: ${baseScore ?? 0}đ (mỗi +${unitSize ?? 1} được +${pointsPerUnit ?? 0}đ)`;
    if (bonusThreshold !== undefined && bonusScore !== undefined) {
      text += ` • ≥${bonusThreshold}: +${bonusScore}đ`;
    }
    const rawCap =
      cap !== undefined && cap !== null && String(cap).trim() !== '' ? Number(cap) : undefined;
    if (rawCap !== undefined && !Number.isNaN(rawCap) && rawCap > 0) {
      text += ` • Tối đa ${rawCap}đ`;
    }
    return text;
  }
  if (group.method === 'TIERS') {
    const tiers = group.tiers ?? [];
    if (field.type === 'select') {
      const parts = tiers
        .filter((t) => t.optionValue !== undefined)
        .map((t) => `${t.optionValue} (${t.score > 0 ? `+${t.score}` : t.score}đ)`);
      return parts.length > 0 ? parts.join(', ') : 'Chưa cấu hình mức điểm';
    }
    return `${tiers.length} mức điểm thiết lập`;
  }
  if (group.method === 'MATRIX') {
    const secField = allFields?.find((f) => f.key === group.secondaryFieldKey);
    return `Bảng tra với "${secField?.label ?? group.secondaryFieldKey ?? 'chưa chọn'}" (${(group.matrix ?? []).length} ô)`;
  }
  return 'Chưa cấu hình chi tiết';
}
