import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionFormBlock,
  CriterionFormLayout,
  CriterionQuestionBlock,
  QuestionControl,
} from '@/features/scoring/types/scoring.types';

export function slugifyKey(raw: string): string {
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (!normalized) {
    return 'FIELD';
  }
  return /^[A-Z]/.test(normalized) ? normalized : `F_${normalized}`;
}

export function generateBlockId(prefix = 'blk'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getDefaultControlForField(field: AchievementAttributeField): QuestionControl {
  if (field.type === 'select') {
    return 'radio';
  }
  return 'default';
}

export function createDefaultLayout(fields: AchievementAttributeField[]): CriterionFormLayout {
  const nonFileFields = fields.filter((f) => f.type !== 'file');
  const fileFields = fields.filter((f) => f.type === 'file');
  const sorted = [...nonFileFields, ...fileFields];

  const blocks: CriterionFormBlock[] = sorted.map((field) => ({
    id: `blk_q_${field.key}`,
    type: 'QUESTION',
    fieldKey: field.key,
    control: getDefaultControlForField(field),
  }));

  return {
    version: 1,
    blocks,
  };
}

export function normalizeFormLayout(
  layout: CriterionFormLayout | null | undefined,
  fields: AchievementAttributeField[],
): CriterionFormLayout {
  if (!layout || !Array.isArray(layout.blocks) || layout.blocks.length === 0) {
    return createDefaultLayout(fields);
  }

  const validFieldKeys = new Set(fields.map((f) => f.key));
  const seenBlockIds = new Set<string>();
  const seenFieldKeys = new Set<string>();

  const cleanedBlocks: CriterionFormBlock[] = [];

  for (const block of layout.blocks) {
    if (!block?.id || !block?.type) {
      continue;
    }

    const blockId = seenBlockIds.has(block.id) ? generateBlockId('blk') : block.id;
    seenBlockIds.add(blockId);

    if (block.type === 'QUESTION') {
      const qBlock = block as CriterionQuestionBlock;
      if (!qBlock.fieldKey || !validFieldKeys.has(qBlock.fieldKey)) {
        continue;
      }
      if (seenFieldKeys.has(qBlock.fieldKey)) {
        continue;
      }
      seenFieldKeys.add(qBlock.fieldKey);
      cleanedBlocks.push({
        ...qBlock,
        id: blockId,
        control: qBlock.control ?? 'default',
      });
    } else {
      cleanedBlocks.push({
        ...block,
        id: blockId,
      });
    }
  }

  // Ensure every field from fields exists in layout
  for (const field of fields) {
    if (!seenFieldKeys.has(field.key)) {
      cleanedBlocks.push({
        id: `blk_q_${field.key}`,
        type: 'QUESTION',
        fieldKey: field.key,
        control: getDefaultControlForField(field),
      });
      seenFieldKeys.add(field.key);
    }
  }

  // Ensure file question blocks are always positioned at the very end
  const nonFileBlocks = cleanedBlocks.filter((b) => {
    if (b.type !== 'QUESTION') {
      return true;
    }
    const f = fields.find((item) => item.key === (b as CriterionQuestionBlock).fieldKey);
    return f?.type !== 'file';
  });
  const fileBlocks = cleanedBlocks.filter((b) => {
    if (b.type !== 'QUESTION') {
      return false;
    }
    const f = fields.find((item) => item.key === (b as CriterionQuestionBlock).fieldKey);
    return f?.type === 'file';
  });

  return {
    version: 1,
    blocks: [...nonFileBlocks, ...fileBlocks],
  };
}

export function validateFormLayout(
  layout: CriterionFormLayout,
  fields: AchievementAttributeField[],
): string[] {
  const errors: string[] = [];
  const fieldKeys = new Set(fields.map((f) => f.key));
  const seenBlockIds = new Set<string>();
  const seenFieldKeys = new Set<string>();

  for (const block of layout.blocks) {
    if (seenBlockIds.has(block.id)) {
      errors.push(`Mã khối '${block.id}' bị trùng lặp.`);
    }
    seenBlockIds.add(block.id);

    if (block.type === 'QUESTION') {
      const qBlock = block as CriterionQuestionBlock;
      if (!fieldKeys.has(qBlock.fieldKey)) {
        errors.push(`Khối quy tắc tham chiếu trường không tồn tại: '${qBlock.fieldKey}'.`);
      }
      if (seenFieldKeys.has(qBlock.fieldKey)) {
        errors.push(`Trường '${qBlock.fieldKey}' xuất hiện nhiều hơn một lần trong layout.`);
      }
      seenFieldKeys.add(qBlock.fieldKey);
    }
  }

  return errors;
}
