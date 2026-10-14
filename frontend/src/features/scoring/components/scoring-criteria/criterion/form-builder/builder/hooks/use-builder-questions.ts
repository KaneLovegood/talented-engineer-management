'use client';

import { type Dispatch, type SetStateAction, useMemo, useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionFormBlock,
  CriterionFormLayout,
  CriterionQuestionBlock,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';

import { generateBlockId, normalizeFormLayout, slugifyKey } from '../../form-layout.adapter';

export function useBuilderQuestions(
  fields: AchievementAttributeField[],
  setFields: Dispatch<SetStateAction<AchievementAttributeField[]>>,
  scoringGroups: ScoringGroup[],
  setScoringGroups: Dispatch<SetStateAction<ScoringGroup[]>>,
  setFormLayout: Dispatch<SetStateAction<CriterionFormLayout>>,
  setActiveBlockId: (id: string | null) => void,
  activeBlockId: string | null,
  setPendingDeleteBlock: (
    v: { block: CriterionQuestionBlock; warningMessage: string } | null,
  ) => void,
) {
  const fieldsMap = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);

  const scoringGroupsByFieldKey = useMemo(() => {
    const map = new Map<string, ScoringGroup>();
    for (const g of scoringGroups) {
      map.set(g.fieldKey, g);
    }
    return map;
  }, [scoringGroups]);

  const handleUpdateField = (updatedField: AchievementAttributeField) => {
    const normalized =
      updatedField.type === 'file' && !updatedField.required
        ? { ...updatedField, required: true }
        : updatedField;
    setFields((prev) => prev.map((f) => (f.key === normalized.key ? normalized : f)));
  };

  const handleUpdateBlock = (updatedBlock: CriterionFormBlock) => {
    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      return {
        ...normalized,
        blocks: normalized.blocks.map((b) => (b.id === updatedBlock.id ? updatedBlock : b)),
      };
    });
  };

  const handleUpdateScoringGroup = (group: ScoringGroup) => {
    setScoringGroups((prev) => {
      const idx = prev.findIndex((g) => g.id === group.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = group;
        return next;
      }
      return [...prev, group];
    });
  };

  const handleRemoveScoringGroup = (fieldKey: string) => {
    setScoringGroups((prev) =>
      prev.filter((g) => g.fieldKey !== fieldKey && g.secondaryFieldKey !== fieldKey),
    );
  };

  const generateUniqueFieldKey = (base: string): string => {
    const slug = slugifyKey(base);
    const existing = new Set(fields.map((f) => f.key));
    if (!existing.has(slug)) {
      return slug;
    }
    let counter = 2;
    while (existing.has(`${slug}_${counter}`)) {
      counter++;
    }
    return `${slug}_${counter}`;
  };

  const handleAddQuestion = () => {
    const ruleCount = fields.filter((f) => f.type !== 'file').length + 1;
    const label = `Quy tắc ${ruleCount}`;
    const key = generateUniqueFieldKey(label);
    const newField: AchievementAttributeField = {
      key,
      label,
      type: 'text',
      required: true,
    };
    const blockId = generateBlockId('blk_q');
    const newBlock: CriterionQuestionBlock = {
      id: blockId,
      type: 'QUESTION',
      fieldKey: key,
      control: 'default',
    };

    const nextFields = (() => {
      const nonFiles = fields.filter((f) => f.type !== 'file');
      const fileFiles = fields.filter((f) => f.type === 'file');
      return [...nonFiles, newField, ...fileFiles];
    })();

    setFields(nextFields);
    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      const blocks = [...normalized.blocks];
      const fileIndex = blocks.findIndex((b) => {
        if (b.type !== 'QUESTION') {
          return false;
        }
        const fKey = (b as CriterionQuestionBlock).fieldKey;
        return fieldsMap.get(fKey)?.type === 'file';
      });
      if (fileIndex >= 0) {
        blocks.splice(fileIndex, 0, newBlock);
      } else {
        blocks.push(newBlock);
      }
      return normalizeFormLayout({ version: 1, blocks }, nextFields);
    });
    setActiveBlockId(blockId);
  };

  const handleDuplicateQuestion = (block: CriterionQuestionBlock) => {
    const sourceField = fieldsMap.get(block.fieldKey);
    if (!sourceField || sourceField.type === 'file') {
      return;
    }
    const newKey = generateUniqueFieldKey(`${sourceField.key}_COPY`);
    const newField: AchievementAttributeField = {
      ...sourceField,
      key: newKey,
      label: `${sourceField.label} (Bản sao)`,
      options: sourceField.options ? [...sourceField.options] : undefined,
    };
    const newBlockId = generateBlockId('blk_q');
    const newBlock: CriterionQuestionBlock = {
      ...block,
      id: newBlockId,
      fieldKey: newKey,
    };
    const existingGroup = scoringGroupsByFieldKey.get(block.fieldKey);
    if (existingGroup && existingGroup.method !== 'MATRIX') {
      const clonedGroup: ScoringGroup = {
        ...existingGroup,
        id: generateBlockId(`grp_${newKey}`),
        fieldKey: newKey,
        tiers: existingGroup.tiers ? JSON.parse(JSON.stringify(existingGroup.tiers)) : undefined,
        linear: existingGroup.linear ? { ...existingGroup.linear } : undefined,
      };
      setScoringGroups((prev) => [...prev, clonedGroup]);
    }
    setFields((prev) => {
      const nonFiles = prev.filter((f) => f.type !== 'file');
      const fileFiles = prev.filter((f) => f.type === 'file');
      return [...nonFiles, newField, ...fileFiles];
    });
    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      const insertIndex = normalized.blocks.findIndex((b) => b.id === block.id);
      const nextBlocks = [...normalized.blocks];
      if (insertIndex >= 0) {
        nextBlocks.splice(insertIndex + 1, 0, newBlock);
      } else {
        const fileIndex = nextBlocks.findIndex((b) => {
          if (b.type !== 'QUESTION') {
            return false;
          }
          return fieldsMap.get((b as CriterionQuestionBlock).fieldKey)?.type === 'file';
        });
        if (fileIndex >= 0) {
          nextBlocks.splice(fileIndex, 0, newBlock);
        } else {
          nextBlocks.push(newBlock);
        }
      }
      return normalizeFormLayout({ version: 1, blocks: nextBlocks }, [...fields, newField]);
    });
    setActiveBlockId(newBlockId);
  };

  const executeDeleteQuestion = (block: CriterionQuestionBlock, cleanScoring: boolean) => {
    if (cleanScoring) {
      setScoringGroups((prev) =>
        prev.filter((g) => g.fieldKey !== block.fieldKey && g.secondaryFieldKey !== block.fieldKey),
      );
    }
    setFields((prev) => prev.filter((f) => f.key !== block.fieldKey));
    setFormLayout((prev) => ({
      version: 1,
      blocks: prev.blocks.filter((b) => b.id !== block.id),
    }));
    if (activeBlockId === block.id) {
      setActiveBlockId(null);
    }
  };

  const handleDeleteQuestion = (block: CriterionQuestionBlock) => {
    const targetField = fieldsMap.get(block.fieldKey);
    if (targetField?.type === 'file') {
      return;
    }
    const isDirectlyScored = scoringGroupsByFieldKey.has(block.fieldKey);
    const isUsedInMatrix = scoringGroups.some((g) => g.secondaryFieldKey === block.fieldKey);
    if (isDirectlyScored || isUsedInMatrix) {
      const warningMessage = isUsedInMatrix
        ? `Quy tắc '${block.fieldKey}' đang được sử dụng trong quy tắc Ma trận điểm của quy tắc khác. Xóa quy tắc này sẽ hủy bỏ các cấu hình tính điểm liên quan. Bạn có chắc chắn muốn xóa không?`
        : `Quy tắc này đang được gắn cấu hình tính điểm. Xóa quy tắc cũng sẽ xóa cấu hình chấm điểm tương ứng. Bạn có chắc chắn muốn xóa không?`;
      setPendingDeleteBlock({ block, warningMessage });
      return;
    }
    executeDeleteQuestion(block, false);
  };

  const handleDeleteBlock = (blockId: string) => {
    setFormLayout((prev) => ({
      version: 1,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
    if (activeBlockId === blockId) {
      setActiveBlockId(null);
    }
  };

  return {
    fieldsMap,
    scoringGroupsByFieldKey,
    handleAddQuestion,
    handleDeleteBlock,
    handleDeleteQuestion,
    handleDuplicateQuestion,
    handleRemoveScoringGroup,
    handleUpdateBlock,
    handleUpdateField,
    handleUpdateScoringGroup,
    executeDeleteQuestion,
  };
}

export function useBuilderActiveBlock() {
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [pendingDeleteBlock, setPendingDeleteBlock] = useState<{
    block: CriterionQuestionBlock;
    warningMessage: string;
  } | null>(null);
  return { activeBlockId, pendingDeleteBlock, setActiveBlockId, setPendingDeleteBlock };
}
