import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { isFailedCreditsField } from '@/features/achievements/utils/criterion-floor';
import type { CriterionScoringConfig } from '@/features/scoring/types/scoring.types';
import { isOtherOptionValue, OTHER_OPTION_VALUE } from '@/features/scoring/utils/criterion-scoring';

export const formRendererInputClass =
  'w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-accent focus:ring-1 focus:ring-accent/15 disabled:bg-slate-100';

export function getFieldHelperText(field: AchievementAttributeField): string {
  const v = field.validation;
  const isFailedCredits = isFailedCreditsField(field);

  if (isFailedCredits && field.type === 'number') {
    const max = v?.max !== undefined && v.max !== null ? v.max : 0;
    const parts = [`tối đa ${max}`];
    if (v?.integer) {
      parts.push('số nguyên');
    }
    return `Giới hạn: ${parts.join(', ')}`;
  }

  if (!v) {
    return '';
  }

  if (field.type === 'number') {
    const parts: string[] = [];

    if (v.min !== undefined && v.min !== null && v.max !== undefined && v.max !== null) {
      if (v.min === v.max) {
        parts.push(`chính xác ${v.min}`);
      } else {
        parts.push(`từ ${v.min} đến ${v.max}`);
      }
    } else if (v.max !== undefined && v.max !== null) {
      parts.push(`tối đa ${v.max}`);
    } else if (v.min !== undefined && v.min !== null) {
      parts.push(`tối thiểu ${v.min}`);
    }
    if (v.integer) {
      parts.push('số nguyên');
    }
    return parts.length > 0 ? `Giới hạn: ${parts.join(', ')}` : '';
  }

  if (field.type === 'text' || field.type === 'textarea') {
    const parts: string[] = [];
    if (
      v.minLength !== undefined &&
      v.minLength !== null &&
      v.maxLength !== undefined &&
      v.maxLength !== null
    ) {
      parts.push(`từ ${v.minLength} đến ${v.maxLength} ký tự`);
    } else if (v.minLength !== undefined && v.minLength !== null) {
      parts.push(`tối thiểu ${v.minLength} ký tự`);
    } else if (v.maxLength !== undefined && v.maxLength !== null) {
      parts.push(`tối đa ${v.maxLength} ký tự`);
    }
    return parts.length > 0 ? `Độ dài: ${parts.join(', ')}` : '';
  }

  return '';
}

export function buildOptionScoresMap(
  scoringConfig: CriterionScoringConfig | null | undefined,
): Map<string, number> {
  const map = new Map<string, number>();
  if (!scoringConfig?.groups) {
    return map;
  }
  for (const group of scoringConfig.groups) {
    if (group.method === 'TIERS' && group.tiers) {
      for (const tier of group.tiers) {
        if (tier.optionValue !== undefined && tier.optionValue !== null) {
          map.set(`${group.fieldKey}:::${tier.optionValue}`, tier.score);
        }
      }
    }
  }
  return map;
}

export function getOptionScoreForField(
  optionScoresMap: Map<string, number>,
  fieldKey: string,
  optionValue: string,
): number | undefined {
  const exact = optionScoresMap.get(`${fieldKey}:::${optionValue}`);
  if (exact !== undefined) {
    return exact;
  }
  // Tier "Khác" có thể lưu dưới dạng viết hoa/thường khác nhau ở dữ liệu cũ.
  for (const [key, score] of optionScoresMap) {
    const separator = `${fieldKey}:::`;
    if (key.startsWith(separator) && isOtherOptionValue(key.slice(separator.length))) {
      return score;
    }
  }
  return undefined;
}

export { isOtherOptionValue, OTHER_OPTION_VALUE };

export function toSelectedList(currentValue: unknown): string[] {
  if (Array.isArray(currentValue)) {
    return currentValue.map(String);
  }
  if (currentValue === undefined || currentValue === null || currentValue === '') {
    return [];
  }
  return [String(currentValue)];
}

export function findOtherItem(
  selectedList: string[],
  options: string[] | undefined,
): string | undefined {
  return selectedList.find(
    (v) =>
      String(v).startsWith('Khác') ||
      String(v).startsWith('Mục khác') ||
      (!options?.includes(String(v)) && String(v).trim().length > 0),
  );
}

export function isOtherSelectedForValue(
  currentValue: unknown,
  options: string[] | undefined,
): boolean {
  if (!currentValue) {
    return false;
  }
  const raw = String(currentValue);
  return (
    raw.startsWith('Khác') ||
    raw.startsWith('Mục khác') ||
    (!options?.includes(raw) && raw.trim().length > 0)
  );
}

export function extractOtherText(raw: string, options: string[] | undefined): string {
  if (raw.startsWith('Khác: ')) {
    return raw.slice(6);
  }
  if (raw === 'Khác' || raw === 'Mục khác') {
    return '';
  }
  if (!options?.includes(raw)) {
    return raw;
  }
  return '';
}

export function shouldShowEvidenceSection(
  hasFileQuestionBlocks: boolean,
  showEvidenceUpload: boolean | undefined,
  allowMultipleEvidence: boolean | undefined,
): boolean {
  return !hasFileQuestionBlocks && (showEvidenceUpload ?? allowMultipleEvidence !== undefined);
}
