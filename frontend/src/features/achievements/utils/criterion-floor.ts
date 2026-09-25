import type {
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';

export interface CriterionFloorRule {
  floor: number;
  fieldKey?: string;
  label: string;
  scale?: number;
  unit?: string;
}

/**
 * Extracts the floor score (điểm sàn / cutoff) rule from a criterion.
 * Supports:
 * 1. gpaConfig.minimumGpa
 * 2. creditConfig.minimumPassedCredits
 * 3. professionalTrainingConfig.minimumDurationHours
 * 4. scoring.groups with LINEAR threshold or TIERS min
 * 5. criterion.condition regex matching (e.g. "≥ 3.2" or "tối thiểu: 3.2")
 * 6. inputSchema number validation.min
 */
export function getCriterionFloorRule(
  criterion?: ActiveCycleCriterion | null | Record<string, any>,
): CriterionFloorRule | null {
  if (!criterion) {
    return null;
  }

  // 1. GPA Config
  if (
    criterion.gpaConfig &&
    criterion.gpaConfig.minimumGpa !== undefined &&
    criterion.gpaConfig.minimumGpa !== null &&
    !isNaN(Number(criterion.gpaConfig.minimumGpa))
  ) {
    const floor = Number(criterion.gpaConfig.minimumGpa);
    return {
      floor,
      fieldKey: 'GPA',
      label: `GPA tối thiểu (≥ ${floor})`,
      scale: criterion.gpaConfig.scale ?? 4,
      unit: 'điểm',
    };
  }

  // 2. Credit Regulation Config
  if (
    criterion.creditConfig &&
    criterion.creditConfig.minimumPassedCredits !== undefined &&
    criterion.creditConfig.minimumPassedCredits !== null &&
    !isNaN(Number(criterion.creditConfig.minimumPassedCredits))
  ) {
    const floor = Number(criterion.creditConfig.minimumPassedCredits);
    return {
      floor,
      fieldKey: 'creditsCompleted',
      label: `Số tín chỉ tích lũy tối thiểu (≥ ${floor})`,
      unit: 'tín chỉ',
    };
  }

  // 3. Professional Training Config
  if (
    criterion.professionalTrainingConfig &&
    criterion.professionalTrainingConfig.minimumDurationHours !== undefined &&
    criterion.professionalTrainingConfig.minimumDurationHours !== null &&
    !isNaN(Number(criterion.professionalTrainingConfig.minimumDurationHours))
  ) {
    const floor = Number(criterion.professionalTrainingConfig.minimumDurationHours);
    return {
      floor,
      fieldKey: 'durationHours',
      label: `Thời lượng tối thiểu (≥ ${floor} giờ)`,
      unit: 'giờ',
    };
  }

  // 4. Scoring groups (LINEAR threshold or TIERS min)
  if (
    criterion.scoring &&
    Array.isArray(criterion.scoring.groups) &&
    criterion.scoring.groups.length > 0
  ) {
    for (const group of criterion.scoring.groups) {
      if (
        group.method === 'LINEAR' &&
        group.linear?.threshold !== undefined &&
        group.linear.threshold !== null &&
        !isNaN(Number(group.linear.threshold)) &&
        Number(group.linear.threshold) > 0
      ) {
        const floor = Number(group.linear.threshold);
        return {
          floor,
          fieldKey: group.fieldKey,
          label: `Điểm sàn tối thiểu (≥ ${floor})`,
          unit: 'điểm',
        };
      }

      if (group.method === 'TIERS' && Array.isArray(group.tiers) && group.tiers.length > 0) {
        const tierMins = group.tiers
          .filter((t: any) => t.score > 0 || group.disqualifyIfUnmatched)
          .map((t: any) => (t.min !== undefined && t.min !== null ? Number(t.min) : undefined))
          .filter((v: any): v is number => v !== undefined && !isNaN(v) && v > 0);

        if (tierMins.length > 0) {
          const floor = Math.min(...tierMins);
          return {
            floor,
            fieldKey: group.fieldKey,
            label: `Điểm sàn tối thiểu (≥ ${floor})`,
            unit: 'điểm',
          };
        }
      }
    }
  }

  // 5. Condition text regex fallback (e.g. "GPA tích lũy tối thiểu: ≥ 3.2" or "≥ 3.2")
  if (typeof criterion.condition === 'string' && criterion.condition.trim()) {
    const match = criterion.condition.match(
      /(?:GPA[^:\d]*|tối thiểu[^:\d]*|[≥>=]\s*)[≥>=:\s]+(\d+(?:\.\d+)?)/i,
    );
    if (match && match[1]) {
      const floor = Number(match[1]);
      if (!isNaN(floor) && floor > 0) {
        return {
          floor,
          fieldKey: 'GPA',
          label: `Điểm sàn tối thiểu (≥ ${floor})`,
          unit: floor <= 10 ? 'điểm' : '',
        };
      }
    }
  }

  // 6. Input Schema validation.min fallback
  if (Array.isArray(criterion.inputSchema)) {
    const numField = criterion.inputSchema.find(
      (f: any) =>
        f.type === 'number' && f.validation?.min !== undefined && Number(f.validation.min) > 0,
    );
    if (numField && numField.validation?.min) {
      const floor = Number(numField.validation.min);
      return {
        floor,
        fieldKey: numField.key,
        label: `${numField.label || 'Điểm'} tối thiểu (≥ ${floor})`,
        unit: 'điểm',
      };
    }
  }

  return null;
}

/**
 * Extracts the primary numeric score/value of an achievement, checking both
 * numericValue and all known attribute keys.
 */
export function getAchievementScoreValue(
  achievement?: Partial<StudentAchievement> | null,
  preferredFieldKey?: string,
): number | null {
  if (!achievement) {
    return null;
  }

  if (
    achievement.numericValue !== null &&
    achievement.numericValue !== undefined &&
    !isNaN(Number(achievement.numericValue))
  ) {
    return Number(achievement.numericValue);
  }

  const attrs = (achievement.attributes as Record<string, unknown>) ?? {};

  // Check preferred field key first
  if (
    preferredFieldKey &&
    attrs[preferredFieldKey] !== undefined &&
    attrs[preferredFieldKey] !== null &&
    attrs[preferredFieldKey] !== ''
  ) {
    const val = Number(attrs[preferredFieldKey]);
    if (!isNaN(val)) {
      return val;
    }
  }

  // Standard attribute keys
  const candidateKeys = [
    'GPA',
    'gpa',
    'gradePointAverage',
    'SCORE_AVG_4',
    'score',
    'conductScore',
    'creditsCompleted',
    'durationHours',
    'diem',
    'point',
    'value',
  ];

  for (const k of candidateKeys) {
    if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== '') {
      const val = Number(attrs[k]);
      if (!isNaN(val)) {
        return val;
      }
    }
  }

  // Any numeric attribute
  for (const [k, v] of Object.entries(attrs)) {
    if (typeof v === 'number' && !isNaN(v)) {
      return v;
    }
    if (
      typeof v === 'string' &&
      /^\d+(\.\d+)?$/.test(v.trim()) &&
      /score|diem|gpa|point|tin_chi|credit/i.test(k)
    ) {
      return Number(v);
    }
  }

  return null;
}

export interface FailedCreditsRule {
  fieldKey?: string;
  maxAllowed: number;
  label: string;
}

/**
 * Checks if an attribute field is for failed or in-progress credits.
 */
export function isFailedCreditsField(
  field?: { key?: string; label?: string; mapsTo?: string } | null,
): boolean {
  if (!field) {
    return false;
  }
  const label = field.label || '';
  const key = field.key || '';
  const mapsTo = field.mapsTo || '';
  return (
    /không đạt|nợ|chưa đạt/i.test(label) ||
    /fail|no_tin_chi|khong_dat|tin_chi_no/i.test(key) ||
    key === 'creditsFailedOrInProgress' ||
    key === 'CREDITS_FAILED' ||
    key === 'creditsFailed' ||
    mapsTo === 'CREDITS_FAILED' ||
    mapsTo === 'creditsFailedOrInProgress'
  );
}

/**
 * Extracts the rule for maximum allowed failed credits from criterion.
 */
export function getCriterionFailedCreditsRule(
  criterion?: ActiveCycleCriterion | null | Record<string, any>,
): FailedCreditsRule | null {
  if (!criterion) {
    return null;
  }

  // 1. From creditConfig
  if (criterion.creditConfig) {
    const maxAllowed = criterion.creditConfig.allowFailedCredits
      ? (criterion.creditConfig.allowedFailedCredits ?? 0)
      : 0;
    return {
      fieldKey: 'creditsFailedOrInProgress',
      maxAllowed,
      label: `Tối đa ${maxAllowed}`,
    };
  }

  // 2. From condition text
  if (typeof criterion.condition === 'string') {
    if (
      /không nợ môn|không nợ tín chỉ|0 tín chỉ không đạt|không có tín chỉ không đạt/i.test(
        criterion.condition,
      )
    ) {
      return {
        fieldKey: 'creditsFailedOrInProgress',
        maxAllowed: 0,
        label: 'Tối đa 0',
      };
    }
    const match = criterion.condition.match(/nợ tối đa\s*(\d+)\s*tín chỉ/i);
    if (match && match[1]) {
      const maxAllowed = Number(match[1]);
      if (!isNaN(maxAllowed)) {
        return {
          fieldKey: 'creditsFailedOrInProgress',
          maxAllowed,
          label: `Tối đa ${maxAllowed}`,
        };
      }
    }
  }

  // 3. From inputSchema
  if (Array.isArray(criterion.inputSchema)) {
    const failedField = criterion.inputSchema.find(
      (f: any) => f.type === 'number' && isFailedCreditsField(f),
    );
    if (failedField) {
      const maxAllowed =
        failedField.validation?.max !== undefined && failedField.validation?.max !== null
          ? Number(failedField.validation.max)
          : 0;
      return {
        fieldKey: failedField.key,
        maxAllowed: isNaN(maxAllowed) ? 0 : maxAllowed,
        label: `Tối đa ${isNaN(maxAllowed) ? 0 : maxAllowed}`,
      };
    }
  }

  // 4. Fallback for any credit regulation criterion
  const norm = `${criterion.code || ''} ${criterion.name || ''}`.toUpperCase();
  if (norm.includes('CREDIT') || norm.includes('TIN_CHI') || norm.includes('TÍN CHỈ')) {
    return {
      fieldKey: 'creditsFailedOrInProgress',
      maxAllowed: 0,
      label: 'Tối đa 0',
    };
  }

  return null;
}

/**
 * Checks whether an achievement fails to meet the floor score or exceeds max failed credits of a criterion.
 */
export function isAchievementBelowFloor(
  achievement: Partial<StudentAchievement> | null | undefined,
  criterion?: ActiveCycleCriterion | null | Record<string, any>,
): {
  isBelow: boolean;
  floor: number;
  score: number | null;
  label: string;
} {
  if (!achievement) {
    return { isBelow: false, floor: 0, score: null, label: '' };
  }

  // Check failed credits limit
  const failedCreditsRule = getCriterionFailedCreditsRule(criterion);
  if (failedCreditsRule && achievement.attributes) {
    const attrs = (achievement.attributes as Record<string, unknown>) ?? {};
    let failedVal = failedCreditsRule.fieldKey ? attrs[failedCreditsRule.fieldKey] : undefined;
    if (failedVal === undefined || failedVal === null || failedVal === '') {
      failedVal =
        attrs.creditsFailedOrInProgress ??
        attrs.CREDITS_FAILED ??
        attrs.creditsFailed ??
        attrs.no_tin_chi ??
        attrs.tin_chi_no;
    }
    if (failedVal === undefined || failedVal === null || failedVal === '') {
      const matchedKey = Object.keys(attrs).find((k) => /fail|không đạt|nợ|no_tin_chi/i.test(k));
      if (matchedKey) {
        failedVal = attrs[matchedKey];
      }
    }
    if (failedVal !== undefined && failedVal !== null && failedVal !== '') {
      const numFailed = Number(failedVal);
      if (!isNaN(numFailed) && numFailed > failedCreditsRule.maxAllowed) {
        return {
          isBelow: true,
          floor: failedCreditsRule.maxAllowed,
          score: numFailed,
          label: `Số tín chỉ không đạt (${numFailed}) vượt quá mức tối đa cho phép (${failedCreditsRule.maxAllowed})`,
        };
      }
    }
  }

  const floorRule = getCriterionFloorRule(criterion);
  if (!floorRule) {
    return { isBelow: false, floor: 0, score: null, label: '' };
  }

  const score = getAchievementScoreValue(achievement, floorRule.fieldKey);
  if (score !== null && score < floorRule.floor) {
    return {
      isBelow: true,
      floor: floorRule.floor,
      score,
      label: floorRule.label,
    };
  }

  return { isBelow: false, floor: floorRule.floor, score, label: floorRule.label };
}
