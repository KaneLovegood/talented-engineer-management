import { SAMPLE_STUDENT_DATA, VARIABLE_FRIENDLY_NAMES } from './form-variables.types';

export function fillFormPlaceholders(
  templateHtml: string,
  variables: Record<string, string | undefined | null>,
): string {
  if (!templateHtml) {
    return '';
  }
  return templateHtml.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    const val = variables[key];
    return val !== undefined && val !== null ? val : match;
  });
}

/**
 * Fill per-criterion values into `{{criterion:CODE}}` placeholders.
 * CODE matches the scoring criterion code case-insensitively.
 */
export function fillCriterionPlaceholders(
  templateHtml: string,
  values: Record<string, string | undefined | null>,
): string {
  if (!templateHtml) {
    return '';
  }
  return templateHtml.replace(
    /\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g,
    (match, code) => {
      const raw = String(code);
      const val = values[raw] ?? values[raw.toUpperCase()] ?? values[raw.toLowerCase()];
      return val !== undefined && val !== null && val !== '' ? val : match;
    },
  );
}

/** List criterion codes currently assigned in a template (`{{criterion:CODE}}`). */
export function extractCriterionCodes(templateHtml: string): string[] {
  if (!templateHtml) {
    return [];
  }
  const found = new Set<string>();
  const pattern = /\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(templateHtml)) !== null) {
    found.add(m[1].toUpperCase());
  }
  return Array.from(found);
}

export function formatHtmlWithBadges(html: string): string {
  if (!html) {
    return '';
  }
  return html.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    const label = VARIABLE_FRIENDLY_NAMES[key] || key;
    return `<span class="inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-accent border border-blue-200 select-all" contenteditable="false" data-var="${key}">🏷️ ${label}</span>`;
  });
}

export function formatHtmlWithSample(html: string): string {
  if (!html) {
    return '';
  }
  return fillFormPlaceholders(html, SAMPLE_STUDENT_DATA);
}

/** Trường nhập liệu tối thiểu cần để minh họa nội dung bên trong một tiêu chí. */
export interface CriterionInputFieldLike {
  key: string;
  label: string;
  options?: string[];
  placeholder?: string;
  type: string;
  validation?: { max?: number; min?: number } | null;
}
