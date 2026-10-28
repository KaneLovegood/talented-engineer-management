import createDOMPurify from 'dompurify';
import serverDOMPurify from 'isomorphic-dompurify';

import { SAMPLE_STUDENT_DATA, VARIABLE_FRIENDLY_NAMES } from './form-variables.types';

/**
 * Escapes characters with special meaning in HTML to prevent XSS injection.
 */
export function escapeHtml(str: string): string {
  if (!str) {
    return '';
  }
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SANITIZE_CONFIG = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
};

interface Purifier {
  sanitize(html: string, config?: unknown): string;
}

// Trình làm sạch theo môi trường. Trình duyệt dùng DOMPurify gắn với `window`
// thật (bản build client của isomorphic-dompurify không kèm jsdom); máy chủ
// dùng bản jsdom của isomorphic-dompurify. Không có trình làm sạch nào thì
// `sanitizeHtml` trả về chuỗi rỗng (fail closed).
function getPurifier(): Purifier | null {
  if (typeof window !== 'undefined') {
    try {
      if (typeof createDOMPurify?.sanitize === 'function') {
        return createDOMPurify;
      }
      return createDOMPurify(window as unknown as Parameters<typeof createDOMPurify>[0]);
    } catch {
      return null;
    }
  }
  return typeof serverDOMPurify?.sanitize === 'function' ? serverDOMPurify : null;
}

/**
 * Sanitizes template HTML, removing script tags, event handlers, and unsafe elements.
 */
export function sanitizeHtml(html: string): string {
  if (!html) {
    return '';
  }
  const purifier = getPurifier();
  if (typeof purifier?.sanitize !== 'function') {
    return '';
  }
  try {
    return purifier.sanitize(html, SANITIZE_CONFIG);
  } catch {
    return '';
  }
}

export function fillFormPlaceholders(
  templateHtml: string,
  variables: Record<string, string | undefined | null>,
): string {
  if (!templateHtml) {
    return '';
  }
  return templateHtml.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    const val = variables[key];
    return val !== undefined && val !== null ? escapeHtml(String(val)) : match;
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
  return templateHtml.replace(/\{\{\s*criterion\s*:\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, code) => {
    const raw = String(code);
    const val = values[raw] ?? values[raw.toUpperCase()] ?? values[raw.toLowerCase()];
    return val !== undefined && val !== null && val !== '' ? escapeHtml(String(val)) : match;
  });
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
    return `<span class="inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-accent border border-blue-200 select-all" contenteditable="false" data-var="${key}">🏷️ ${escapeHtml(label)}</span>`;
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
