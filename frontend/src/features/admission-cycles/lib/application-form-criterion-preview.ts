import type { CriterionInputFieldLike } from '@/features/admission-cycles/types/application-form-template/placeholder-utils';

export interface CriterionPreviewField {
  key: string;
  label: string;
  type: string;
  value: string;
}

export interface CriterionPreviewItem {
  code: string;
  name: string;
  fields: CriterionPreviewField[];
}

export interface AssignableCriterionPreviewSource {
  code: string;
  name: string;
  inputSchema?: CriterionInputFieldLike[] | null;
}

function sampleValue(field: CriterionInputFieldLike): string | null {
  const placeholder = field.placeholder?.trim();
  if (placeholder) {
    return placeholder;
  }

  if (field.type === 'select') {
    return field.options?.map((option) => option?.trim()).find(Boolean) ?? null;
  }

  if (field.type !== 'number') {
    return null;
  }

  const bound = field.validation?.max ?? field.validation?.min;
  if (bound !== undefined && Number.isFinite(Number(bound))) {
    return String(Number(bound));
  }

  const normalized = `${field.key} ${field.label}`
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (/GPA|DIEM TRUNG BINH|HOC LUC/.test(normalized)) {
    return '3.8';
  }
  if (/NO\b|FAILED|OUTSTANDING|CHUA DAT|KHONG DAT/.test(normalized)) {
    return '0';
  }
  if (/TIN CHI|CREDIT/.test(normalized)) {
    return '38';
  }
  if (/REN LUYEN|CONDUCT/.test(normalized)) {
    return '85';
  }
  if (/CHUNG CHI|CERTIFICATE/.test(normalized)) {
    return '6.5';
  }
  if (/\bGIO\b|HOURS|THOI LUONG/.test(normalized)) {
    return '60';
  }
  return null;
}

export function buildCriterionPreviewItem(
  criterion: AssignableCriterionPreviewSource,
): CriterionPreviewItem {
  const fields = (criterion.inputSchema ?? []).flatMap((field) => {
    if (field.type === 'file') {
      return [];
    }
    const label = field.label?.trim() || field.key?.trim();
    const value = sampleValue(field);
    return label && value ? [{ key: field.key, label, type: field.type, value }] : [];
  });
  return { code: criterion.code, name: criterion.name, fields };
}

export function buildCriterionPreviewItems(
  codes: string[],
  criteriaByCode: ReadonlyMap<string, AssignableCriterionPreviewSource>,
): CriterionPreviewItem[] {
  return codes.map((code) => {
    const criterion = criteriaByCode.get(code.toUpperCase());
    return criterion ? buildCriterionPreviewItem(criterion) : { code, name: code, fields: [] };
  });
}

export function buildSubmittedCriterionPreviewItems(
  codes: string[],
  criteriaByCode: ReadonlyMap<string, AssignableCriterionPreviewSource>,
  achievementsByCode: ReadonlyMap<string, ReadonlyArray<{ attributes: Record<string, unknown> }>>,
): CriterionPreviewItem[] {
  return codes.map((code) => {
    const criterion = criteriaByCode.get(code.toUpperCase());
    const fields = (achievementsByCode.get(code.toUpperCase()) ?? []).flatMap((achievement) => {
      const attributes = new Map(
        Object.entries(achievement.attributes ?? {}).map(([key, value]) => [
          key.toUpperCase(),
          value,
        ]),
      );
      return (criterion?.inputSchema ?? []).flatMap((field) => {
        if (field.type === 'file') {
          return [];
        }
        const raw = attributes.get(field.key.toUpperCase());
        const value = Array.isArray(raw)
          ? raw.join(', ')
          : raw === null || raw === undefined
            ? ''
            : String(raw);
        if (!value.trim()) {
          return [];
        }
        return [{ key: field.key, label: field.label || field.key, type: field.type, value }];
      });
    });
    return { code, name: criterion?.name ?? code, fields };
  });
}

/** Compatibility for existing compact criterion labels outside the application preview. */
export function illustrateCriterionInput(
  inputSchema: CriterionInputFieldLike[] | null | undefined,
): string | null {
  const fields = buildCriterionPreviewItem({
    code: '',
    name: '',
    inputSchema: inputSchema ?? [],
  }).fields;
  return fields.length > 0
    ? fields.map(({ label, value }) => `${label}: ${value}`).join(', ')
    : null;
}
