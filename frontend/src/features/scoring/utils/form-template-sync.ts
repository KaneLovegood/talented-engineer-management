import {
  type ApplicationFormTemplateConfig,
  type CanvasDocumentBlock,
  extractCriterionCodes,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { CRITERION_ASSIGNABLE_BLOCK_TYPES } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';

export interface FormTemplateSyncCriterionRef {
  code: string;
  inputSchema?: AssignableCriterionOption['inputSchema'] | null;
  name: string;
}

export interface FormTemplateSyncStatus {
  assignedCodes: Set<string>;
  hasSavedForm: boolean;
  orphanedCodes: string[];
  severity: 'error' | 'ok' | 'warning';
  staleHiddenFieldCount: number;
  unassignedCriteria: Array<{ code: string; name: string }>;
}

interface ComputeSyncParams {
  criteria: readonly FormTemplateSyncCriterionRef[];
  formTemplate: Pick<ApplicationFormTemplateConfig, 'blocks'> | null | undefined;
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null;
}

/**
 * Kiểm tra tính đồng bộ giữa danh sách tiêu chí của phiên bản với bố cục mẫu đơn giấy:
 * - Lệch cứng (error): trên đơn còn {{criterion:CODE}} của tiêu chí đã xóa.
 * - Nhắc nhở (warning): có tiêu chí mới chưa gán lên đơn, hoặc hiddenFieldLabels chứa key cũ.
 */
export function computeFormTemplateSyncStatus({
  criteria,
  formTemplate,
  templateKind,
}: ComputeSyncParams): FormTemplateSyncStatus {
  const blocks = Array.isArray(formTemplate?.blocks) ? formTemplate.blocks : [];
  const hasSavedForm = blocks.length > 0;

  const criteriaByCode = new Map<string, FormTemplateSyncCriterionRef>();
  for (const item of criteria) {
    criteriaByCode.set(item.code.toUpperCase(), item);
  }

  const assignedCodes = new Set<string>();
  const orphanedSet = new Set<string>();
  let staleHiddenFieldCount = 0;

  for (const block of blocks) {
    const isAssignable = CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(block.type);
    const codes = isAssignable ? extractCriterionCodes(block.content ?? '') : [];
    for (const code of codes) {
      assignedCodes.add(code);
      if (!criteriaByCode.has(code)) {
        orphanedSet.add(code);
      }
    }

    if (block.hiddenFieldLabels && typeof block.hiddenFieldLabels === 'object') {
      for (const [rawCode, hiddenKeys] of Object.entries(block.hiddenFieldLabels)) {
        const normalizedCode = rawCode.toUpperCase();
        const criterion = criteriaByCode.get(normalizedCode);
        if (!criterion || !Array.isArray(hiddenKeys) || hiddenKeys.length === 0) {
          continue;
        }
        const validFieldKeys = new Set(
          (criterion.inputSchema ?? []).map((field) => field.key).filter(Boolean),
        );
        for (const hiddenKey of hiddenKeys) {
          if (!validFieldKeys.has(hiddenKey)) {
            staleHiddenFieldCount += 1;
          }
        }
      }
    }
  }

  const shouldCheckUnassigned =
    criteria.length > 0 &&
    (templateKind === 'ADMISSION' || !templateKind || assignedCodes.size > 0);

  const unassignedCriteria = shouldCheckUnassigned
    ? criteria
        .filter((item) => !assignedCodes.has(item.code.toUpperCase()))
        .map((item) => ({ code: item.code, name: item.name }))
    : [];

  const orphanedCodes = [...orphanedSet];
  const severity: FormTemplateSyncStatus['severity'] =
    orphanedCodes.length > 0
      ? 'error'
      : unassignedCriteria.length > 0 || staleHiddenFieldCount > 0
        ? 'warning'
        : 'ok';

  return {
    assignedCodes,
    hasSavedForm,
    orphanedCodes,
    severity,
    staleHiddenFieldCount,
    unassignedCriteria,
  };
}

/**
 * Dọn sạch các key trong hiddenFieldLabels không còn tồn tại trong inputSchema
 * của tiêu chí trước khi lưu mẫu đơn giấy.
 */
export function pruneStaleHiddenFieldLabels(
  blocks: CanvasDocumentBlock[],
  criteria: readonly AssignableCriterionOption[],
): CanvasDocumentBlock[] {
  const fieldKeysByCode = new Map<string, Set<string>>();
  for (const criterion of criteria) {
    fieldKeysByCode.set(
      criterion.code.toUpperCase(),
      new Set((criterion.inputSchema ?? []).map((field) => field.key).filter(Boolean)),
    );
  }

  return blocks.map((block) => {
    if (!block.hiddenFieldLabels || typeof block.hiddenFieldLabels !== 'object') {
      return block;
    }
    const nextHidden: Record<string, string[]> = {};
    let changed = false;

    for (const [rawCode, hiddenKeys] of Object.entries(block.hiddenFieldLabels)) {
      const normalizedCode = rawCode.toUpperCase();
      const validKeys = fieldKeysByCode.get(normalizedCode);
      if (!validKeys || !Array.isArray(hiddenKeys)) {
        changed = true;
        continue;
      }
      const filtered = hiddenKeys.filter((key) => validKeys.has(key));
      if (filtered.length !== hiddenKeys.length) {
        changed = true;
      }
      if (filtered.length > 0) {
        nextHidden[normalizedCode] = filtered;
      }
    }

    if (!changed) {
      return block;
    }
    return {
      ...block,
      hiddenFieldLabels: Object.keys(nextHidden).length > 0 ? nextHidden : undefined,
    };
  });
}
