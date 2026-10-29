import { BadRequestException } from '@nestjs/common';

import type { AchievementAttributeField } from '../achievement.types';
import { AchievementAttributesValidatorService } from '../services/achievement-attributes-validator.service';

export interface CriterionCompatibilityTarget {
  achievementTypeId?: string | null;
  code: string;
  inputSchema: AchievementAttributeField[];
}

export interface CompatibilityEvidence {
  fileId: string;
  /** The target form question this file answers; absent for legacy pooled evidence. */
  fieldKey?: string;
  mimeType: string;
  sizeBytes: number;
}

export interface CriterionCompatibilitySource {
  achievementTypeId: string;
  attributes: Record<string, unknown>;
  numericValue?: number | null;
  level?: string | null;
  /** Only trusted, owned, live file records may be supplied by the caller. */
  evidence?: CompatibilityEvidence[];
}

export interface CriterionCompatibilityIssue {
  code: string;
  fieldKey?: string;
  fieldLabel?: string;
  message: string;
}

export interface CriterionCompatibilityResult {
  matches: boolean;
  issues: CriterionCompatibilityIssue[];
  prefill: { attributes: Record<string, unknown> };
  reusedFields: string[];
  requiresConfirmation: boolean;
}

const validator = new AchievementAttributesValidatorService();
const hasValue = (value: unknown): boolean => value !== undefined && value !== null && value !== '';
const ownValue = (attributes: Record<string, unknown>, key: string): unknown =>
  Object.hasOwn(attributes, key) ? attributes[key] : undefined;
const semanticKey = (field: AchievementAttributeField): string => field.mapsTo || field.key;
const sameType = (a: string, b: string): boolean =>
  a === b || (['text', 'textarea'].includes(a) && ['text', 'textarea'].includes(b));

function reusableValue(
  target: AchievementAttributeField,
  source: CriterionCompatibilitySource,
  sourceSchema: AchievementAttributeField[],
): unknown {
  const exact = sourceSchema.find((field) => field.key === target.key);
  const exactSafe =
    !exact ||
    (sameType(exact.type, target.type) &&
      (!exact.mapsTo || !target.mapsTo || exact.mapsTo === target.mapsTo));
  const direct = ownValue(source.attributes, target.key);
  if (exactSafe && hasValue(direct)) {
    return direct;
  }
  const semantic = semanticKey(target);
  const candidates = sourceSchema.filter(
    (field) =>
      field.key !== target.key &&
      semanticKey(field) === semantic &&
      sameType(field.type, target.type) &&
      hasValue(ownValue(source.attributes, field.key)),
  );
  if (candidates.length === 1) {
    return ownValue(source.attributes, candidates[0].key);
  }
  if (candidates.length > 1) {
    // Ambiguous bindings require an explicit choice; never guess a value.
    return undefined;
  }
  if (target.mapsTo && target.mapsTo !== target.key) {
    const canonicalField = sourceSchema.find((field) => field.key === target.mapsTo);
    const canonicalSafe =
      !canonicalField ||
      (sameType(canonicalField.type, target.type) && semanticKey(canonicalField) === semantic);
    const canonicalValue = ownValue(source.attributes, target.mapsTo);
    if (canonicalSafe && hasValue(canonicalValue)) {
      return canonicalValue;
    }
  }
  if (['GPA', 'CONDUCT_SCORE'].includes(semantic) && source.numericValue !== null) {
    return source.numericValue;
  }
  if (['CERTIFICATE_TYPE', 'AWARD_RANK'].includes(semantic) && source.level) {
    return source.level;
  }
  return undefined;
}

function validateField(field: AchievementAttributeField, value: unknown): void {
  const missing =
    !hasValue(value) ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0);
  if (field.required && missing) {
    throw new BadRequestException({
      code: 'CRITERION_FIELD_REQUIRED',
      message: `Vui lòng bổ sung "${field.label || field.key}".`,
    });
  }
  if (!hasValue(value)) {
    return;
  }
  if (
    field.type === 'number' &&
    ((typeof value !== 'number' && typeof value !== 'string') ||
      (typeof value === 'string' && value.trim() === ''))
  ) {
    throw new BadRequestException(`"${field.label}" phải là số hợp lệ.`);
  }
  if (field.type === 'select') {
    const values = Array.isArray(value) ? value : [value];
    if (values.some((item) => !['string', 'number', 'boolean'].includes(typeof item))) {
      throw new BadRequestException(`"${field.label}" phải là lựa chọn hợp lệ.`);
    }
  }
  if (field.type === 'date') {
    const validString = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value);
    const date = validString ? new Date(value) : new Date(Number.NaN);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== String(value).slice(0, 10)
    ) {
      throw new BadRequestException({
        code: 'INVALID_DATE',
        message: `"${field.label}" phải là ngày hợp lệ.`,
      });
    }
  }
  validator.validate([field], { [field.key]: value });
}

const MIME_EXTENSIONS: Record<string, string[]> = {
  'application/pdf': ['pdf'],
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/gif': ['gif'],
  'image/webp': ['webp'],
  'image/svg+xml': ['svg'],
  'image/bmp': ['bmp'],
  'application/msword': ['doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'text/plain': ['txt'],
  'application/rtf': ['rtf'],
  'application/vnd.oasis.opendocument.text': ['odt'],
  'application/vnd.ms-excel': ['xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'text/csv': ['csv'],
  'application/vnd.oasis.opendocument.spreadsheet': ['ods'],
  'application/vnd.ms-powerpoint': ['ppt'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx'],
  'application/vnd.oasis.opendocument.presentation': ['odp'],
};

function allowsMime(mimeType: string, allowed: string[]): boolean {
  const mime = mimeType.toLowerCase();
  const extensions = MIME_EXTENSIONS[mime] ?? [];
  const categories: Record<string, boolean> = {
    pdf: mime === 'application/pdf',
    image: mime.startsWith('image/'),
    drawing: mime.startsWith('image/'),
    document: extensions.some((ext) => ['doc', 'docx', 'txt', 'rtf', 'odt'].includes(ext)),
    spreadsheet: extensions.some((ext) => ['xls', 'xlsx', 'csv', 'ods'].includes(ext)),
    presentation: extensions.some((ext) => ['ppt', 'pptx', 'odp'].includes(ext)),
    video: mime.startsWith('video/'),
    audio: mime.startsWith('audio/'),
  };
  return allowed.some((item) => {
    const key = item.trim().toLowerCase().replace(/^\./, '');
    return mime === key || extensions.includes(key) || categories[key] === true;
  });
}

function fileIssues(
  field: AchievementAttributeField,
  evidence: CompatibilityEvidence[],
): CriterionCompatibilityIssue[] {
  const issues: CriterionCompatibilityIssue[] = [];
  const add = (code: string, message: string) =>
    issues.push({ code, fieldKey: field.key, fieldLabel: field.label, message });
  if (field.required && evidence.length === 0) {
    add('CRITERION_EVIDENCE_REQUIRED', `Vui lòng bổ sung tệp cho "${field.label}".`);
  }
  const limits = field.validation;
  if (limits?.maxFiles !== undefined && evidence.length > limits.maxFiles) {
    add('MAX_FILES_VIOLATION', `"${field.label}" chỉ cho phép tối đa ${limits.maxFiles} tệp.`);
  }
  for (const file of evidence) {
    if (limits?.maxFileSizeMb && file.sizeBytes > limits.maxFileSizeMb * 1024 * 1024) {
      add('FILE_SIZE_VIOLATION', `Tệp của "${field.label}" vượt quá dung lượng cho phép.`);
    }
    if (limits?.allowedFileTypes?.length && !allowsMime(file.mimeType, limits.allowedFileTypes)) {
      add('FILE_TYPE_VIOLATION', `Tệp của "${field.label}" không đúng định dạng cho phép.`);
    }
  }
  return issues;
}

/** Shape compatibility only: admission conditions, floor scores and reviews remain separate. */
export function evaluateCriterionCompatibility(
  criterion: CriterionCompatibilityTarget,
  source: CriterionCompatibilitySource,
  sourceSchema: AchievementAttributeField[] = [],
): CriterionCompatibilityResult {
  const issues: CriterionCompatibilityIssue[] = [];
  const attributes: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  const reusedFields: string[] = [];
  if (!criterion.achievementTypeId || criterion.achievementTypeId !== source.achievementTypeId) {
    issues.push({
      code: 'ACHIEVEMENT_TYPE_MISMATCH',
      message: 'Loại thành tích chưa phù hợp với tiêu chí này.',
    });
  }
  const evidence = source.evidence ?? [];
  const hasQuestionBindings = evidence.some((file) => Boolean(file.fieldKey));
  for (const field of criterion.inputSchema ?? []) {
    if (field.type === 'file') {
      const questionEvidence = hasQuestionBindings
        ? evidence.filter((file) => file.fieldKey === field.key)
        : evidence;
      const uniqueFiles = [
        ...new Map(questionEvidence.map((file) => [file.fileId, file])).values(),
      ];
      issues.push(...fileIssues(field, uniqueFiles));
      continue;
    }
    const value = reusableValue(field, source, sourceSchema);
    if (hasValue(value)) {
      attributes[field.key] = value;
      reusedFields.push(field.key);
    }
    try {
      validateField(field, value);
    } catch (error) {
      if (!(error instanceof BadRequestException)) {
        throw error;
      }
      const response = error.getResponse();
      const detail =
        typeof response === 'object'
          ? (response as { code?: string; message?: string })
          : undefined;
      issues.push({
        code: detail?.code ?? 'CRITERION_FIELD_INVALID',
        fieldKey: field.key,
        fieldLabel: field.label,
        message: detail?.message ?? String(response),
      });
    }
  }
  return {
    matches: issues.length === 0,
    issues,
    prefill: { attributes },
    reusedFields,
    requiresConfirmation: issues.length > 0,
  };
}
