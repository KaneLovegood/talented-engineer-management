import type { CanvasBlockType } from '@/features/admission-cycles/types/application-form-template.types';

export const LEGACY_ACHIEVEMENT_KEYS =
  'academicResult|languageResult|trainingResult|researchResult';

/** Các khối trường thành tích nhận gán tiêu chí bằng kéo-thả. */
export const CRITERION_ASSIGNABLE_BLOCK_TYPES: CanvasBlockType[] = [
  'ACHIEVEMENT_ACADEMIC',
  'ACHIEVEMENT_LANGUAGE',
  'ACHIEVEMENT_TRAINING',
  'ACHIEVEMENT_RESEARCH',
  'ACHIEVEMENT_CUSTOM',
];

export function criterionPlaceholder(code: string): string {
  return `{{criterion:${code}}}`;
}

export function stripCriterionPlaceholders(content: string | null | undefined): string {
  return (content ?? '').replace(/\{\{\s*criterion\s*:[^}]*\}\}/gi, '');
}

export function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, '');
}
