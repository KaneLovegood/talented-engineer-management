import type {
  AchievementInput,
  AchievementType,
  AiAchievementBatchItem,
  AiAchievementBatchStatus,
  AiAchievementCandidate,
} from '../types/achievement.types';

export type AchievementInputErrors = Record<string, string>;

const ACTIVE_EXTRACTION_JOB_STATUSES = new Set<string>(['QUEUED', 'PROCESSING', 'RETRY_SCHEDULED']);

export function candidateToAchievementInput(candidate: AiAchievementCandidate): AchievementInput {
  return {
    achievementTypeId: candidate.achievementTypeId,
    attributes: candidate.attributes,
    issuedDate: candidate.issuedDate,
    issuer: candidate.issuer,
    level: candidate.level || undefined,
    numericValue: candidate.numericValue ?? undefined,
    textValue: candidate.textValue || undefined,
    title: candidate.title,
  };
}

export function mergeAiReviewDrafts(
  current: Record<string, AchievementInput>,
  items: AiAchievementBatchItem[],
): Record<string, AchievementInput> {
  return Object.fromEntries(
    items.flatMap((item) =>
      ACTIVE_EXTRACTION_JOB_STATUSES.has(item.status)
        ? []
        : [[item.id, current[item.id] ?? candidateToAchievementInput(item.candidate)]],
    ),
  );
}

export function shouldPollAiBatch(status: AiAchievementBatchStatus | undefined): boolean {
  return status === 'PROCESSING';
}

export function validateAchievementInput(
  input: AchievementInput,
  achievementType?: AchievementType,
): AchievementInputErrors {
  const errors: AchievementInputErrors = {};
  if (!input.achievementTypeId) {
    errors.achievementTypeId = 'Vui lòng chọn loại thành tích.';
  }
  if (!input.title.trim()) {
    errors.title = 'Vui lòng nhập tên thành tích.';
  }
  if (!input.issuer.trim()) {
    errors.issuer = 'Vui lòng nhập đơn vị cấp.';
  }
  if (!input.issuedDate) {
    errors.issuedDate = 'Vui lòng chọn ngày cấp.';
  }
  for (const field of achievementType?.attributesSchema ?? []) {
    const value = input.attributes[field.key];
    const errorKey = `attributes.${field.key}`;
    if (field.required && (value === undefined || value === null || value === '')) {
      errors[errorKey] = `Vui lòng nhập ${field.label.toLowerCase()}.`;
      continue;
    }
    if (value === undefined || value === null || value === '') {
      continue;
    }
    if (field.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) {
      errors[errorKey] = `${field.label} phải là số hợp lệ.`;
    }
    if (field.type === 'select' && field.options && !field.options.includes(String(value))) {
      errors[errorKey] = `${field.label} không hợp lệ.`;
    }
  }
  return errors;
}
