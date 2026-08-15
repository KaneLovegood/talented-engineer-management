import type {
  ExtractionConfidenceLevel,
  ExtractionJobStatus,
} from '../../extraction/extraction.types';

export const AI_BATCH_STATUSES = [
  'PROCESSING',
  'READY_FOR_REVIEW',
  'PARTIAL_FAILED',
  'PARTIALLY_CONFIRMED',
  'COMPLETED',
  'FAILED',
] as const;

export type AiBatchStatus = (typeof AI_BATCH_STATUSES)[number];

export interface AiIntakeJobSnapshot {
  status: ExtractionJobStatus;
  confirmedAchievementId: string | null;
}

export interface AiExtractedFieldSnapshot {
  key: string;
  extractedValue: unknown | null;
  correctedValue?: unknown | null;
  qualityScore: number;
  confidenceLevel: ExtractionConfidenceLevel;
}

export interface AchievementCandidate {
  achievementTypeId: string;
  title: string;
  issuer: string;
  issuedDate: string;
  numericValue: number | null;
  textValue: string;
  level: string;
  attributes: Record<string, unknown>;
  lowConfidenceFields: string[];
}

const ACTIVE_JOB_STATUSES = new Set<ExtractionJobStatus>([
  'QUEUED',
  'PROCESSING',
  'RETRY_SCHEDULED',
]);
const REVIEWABLE_JOB_STATUSES = new Set<ExtractionJobStatus>(['COMPLETED', 'NEEDS_REVIEW']);

export function deriveAiBatchStatus(jobs: AiIntakeJobSnapshot[]): AiBatchStatus {
  if (jobs.length === 0 || jobs.some((job) => ACTIVE_JOB_STATUSES.has(job.status))) {
    return 'PROCESSING';
  }

  const confirmedCount = jobs.filter((job) => job.confirmedAchievementId !== null).length;
  if (confirmedCount === jobs.length) {
    return 'COMPLETED';
  }
  if (confirmedCount > 0) {
    return 'PARTIALLY_CONFIRMED';
  }
  const hasReviewableJob = jobs.some((job) => REVIEWABLE_JOB_STATUSES.has(job.status));
  const hasFailedJob = jobs.some((job) => job.status === 'FAILED' || job.status === 'CANCELLED');
  if (hasReviewableJob && hasFailedJob) {
    return 'PARTIAL_FAILED';
  }
  if (hasReviewableJob) {
    return 'READY_FOR_REVIEW';
  }
  return 'FAILED';
}

function effectiveValue(field: AiExtractedFieldSnapshot | undefined): unknown | null {
  if (!field) {
    return null;
  }
  return Object.prototype.hasOwnProperty.call(field, 'correctedValue')
    ? (field.correctedValue ?? null)
    : field.extractedValue;
}

function stringValue(value: unknown | null): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  return '';
}

function numberValue(value: unknown | null): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function camelCase(value: string): string {
  return value.replace(/_([a-z])/g, (_, character: string) => character.toUpperCase());
}

export function buildAchievementCandidate(input: {
  achievementTypeId: string | null;
  selectedDefinitionId: string | null;
  fields: AiExtractedFieldSnapshot[];
}): AchievementCandidate {
  const byKey = new Map(input.fields.map((field) => [field.key, field]));
  const value = (key: string) => effectiveValue(byKey.get(key));
  const isIelts = input.selectedDefinitionId?.toUpperCase() === 'IELTS';

  const reservedKeys = new Set([
    'achievement_title',
    'certificate_name',
    'issued_date',
    'issuer',
    'issuing_organization',
    'level',
    'numeric_value',
    'score',
    'text_value',
    'title',
  ]);
  const attributes = Object.fromEntries(
    input.fields
      .filter((field) => !reservedKeys.has(field.key) && effectiveValue(field) !== null)
      .map((field) => [camelCase(field.key), effectiveValue(field)]),
  );

  const genericTitle =
    stringValue(value('title')) ||
    stringValue(value('achievement_title')) ||
    stringValue(value('certificate_name'));
  const genericIssuer = stringValue(value('issuer')) || stringValue(value('issuing_organization'));
  const genericNumeric = numberValue(value('numeric_value')) ?? numberValue(value('score')) ?? null;

  return {
    achievementTypeId: input.achievementTypeId ?? '',
    attributes: isIelts ? {} : attributes,
    issuedDate: stringValue(value('issued_date')),
    issuer: isIelts
      ? genericIssuer || 'International English Language Testing System'
      : genericIssuer,
    level: stringValue(value('level')),
    lowConfidenceFields: input.fields
      .filter((field) => field.confidenceLevel === 'LOW' || field.qualityScore < 0.7)
      .map((field) => field.key),
    numericValue: isIelts ? numberValue(value('overall_score')) : genericNumeric,
    textValue: stringValue(value('text_value')),
    title: isIelts ? genericTitle || 'Chứng chỉ IELTS' : genericTitle,
  };
}
