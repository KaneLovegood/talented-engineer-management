'use client';

import React, { useEffect, useMemo, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type {
  CriterionFormBlock,
  CriterionFormLayout,
  CriterionQuestionBlock,
  CriterionSectionBlock,
  CriterionTextBlock,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewTab } from '@/features/scoring/utils/criterion-preview';

import { CriterionFormHeader } from './criterion-form-header';
import { FormBuilderToolbar } from './form-builder-toolbar';
import { generateBlockId, normalizeFormLayout, slugifyKey } from './form-layout.adapter';
import { FormSectionCard } from './form-section-card';
import { FormTextBlock } from './form-text-block';
import { QuestionCard } from './question-card';

function DropIndicator({ position = 'top' }: { position?: 'top' | 'bottom' }) {
  return (
    <div className="pointer-events-none relative z-30 h-0 w-full select-none">
      <div
        className={`absolute inset-x-0 flex items-center transition-all duration-150 ${
          position === 'top' ? '-top-[5px]' : 'top-[11px]'
        }`}
      >
        <div className="z-10 size-2.5 shrink-0 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.3)] ring-1 ring-slate-500/80" />
        <div className="-ml-0.5 h-[2.5px] w-full rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.3)] ring-1 ring-slate-500/80" />
      </div>
    </div>
  );
}

export interface CriterionFormBuilderProps {
  name: string;
  setName: (name: string) => void;
  description: string;
  setDescription: (description: string) => void;
  fields: AchievementAttributeField[];
  setFields: React.Dispatch<React.SetStateAction<AchievementAttributeField[]>>;
  scoringGroups: ScoringGroup[];
  setScoringGroups: React.Dispatch<React.SetStateAction<ScoringGroup[]>>;
  formLayout: CriterionFormLayout;
  setFormLayout: React.Dispatch<React.SetStateAction<CriterionFormLayout>>;
  // Settings
  hasMaxScoreCap: boolean;
  setHasMaxScoreCap: (cap: boolean) => void;
  maxScore: number;
  setMaxScore: (score: number) => void;
  calculatedTheoreticalMax: number | null;
  weight: number;
  setWeight: (w: number) => void;
  isMandatory: boolean;
  setIsMandatory: (m: boolean) => void;
  allowMultipleEvidence: boolean;
  setAllowMultipleEvidence: (a: boolean) => void;
  hasEvidence?: boolean;
  setHasEvidence?: (has: boolean) => void;
  // Header Actions
  ruleSetName?: string;
  versionNumber?: number;
  isEditing: boolean;
  isDirty?: boolean;
  canCreateTemplate: boolean;
  isSavingTemplate: boolean;
  isSubmitting: boolean;
  onOpenTemplatePicker: () => void;
  onSaveAsTemplate: () => void;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent | React.MouseEvent) => void;
  onDelete?: () => void;
}

export function CriterionFormBuilder({
  allowMultipleEvidence,
  calculatedTheoreticalMax,
  canCreateTemplate,
  description,
  fields,
  formLayout,
  hasEvidence: _externalHasEvidence,
  hasMaxScoreCap,
  isDirty = true,
  isEditing,
  isMandatory,
  isSavingTemplate,
  isSubmitting,
  maxScore,
  name,
  onClose,
  onDelete,
  onOpenTemplatePicker,
  onSaveAsTemplate,
  onSubmit,
  ruleSetName,
  setDescription,
  setFields,
  setFormLayout,
  setHasEvidence: _externalSetHasEvidence,
  setHasMaxScoreCap: _setHasMaxScoreCap,
  setIsMandatory,
  setAllowMultipleEvidence: _setAllowMultipleEvidence,
  setMaxScore: _setMaxScore,
  setName,
  setScoringGroups,
  setWeight,
  scoringGroups,
  versionNumber,
  weight,
}: CriterionFormBuilderProps) {
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [draggedBlockIndex, setDraggedBlockIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [pendingDeleteBlock, setPendingDeleteBlock] = useState<{
    block: CriterionQuestionBlock;
    warningMessage: string;
  } | null>(null);

  const resolvedLayout = useMemo(
    () => normalizeFormLayout(formLayout, fields),
    [formLayout, fields],
  );

  const fieldsMap = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);

  const scoringGroupsByFieldKey = useMemo(() => {
    const map = new Map<string, ScoringGroup>();
    for (const g of scoringGroups) {
      map.set(g.fieldKey, g);
    }
    return map;
  }, [scoringGroups]);

  // Update a single field ("Tệp minh chứng" is always required)
  const handleUpdateField = (updatedField: AchievementAttributeField) => {
    const normalized =
      updatedField.type === 'file' && !updatedField.required
        ? { ...updatedField, required: true }
        : updatedField;
    setFields((prev) => prev.map((f) => (f.key === normalized.key ? normalized : f)));
  };

  // Update a single block in layout
  const handleUpdateBlock = (updatedBlock: CriterionFormBlock) => {
    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      return {
        ...normalized,
        blocks: normalized.blocks.map((b) => (b.id === updatedBlock.id ? updatedBlock : b)),
      };
    });
  };

  // Update a scoring group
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

  // Remove a scoring group
  const handleRemoveScoringGroup = (fieldKey: string) => {
    setScoringGroups((prev) =>
      prev.filter((g) => g.fieldKey !== fieldKey && g.secondaryFieldKey !== fieldKey),
    );
  };

  // Generate unique field key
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

  // Add Rule (Field)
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

  // Duplicate Question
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

    // Duplicate scoring group if LINEAR or TIERS (do NOT clone MATRIX)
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

  // Delete Question with Dependency Checking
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

  // Delete Block (Section or Text)
  const handleDeleteBlock = (blockId: string) => {
    setFormLayout((prev) => ({
      version: 1,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
    if (activeBlockId === blockId) {
      setActiveBlockId(null);
    }
  };

  // Reorder Blocks via Drag and Drop
  const handleDragStart = (e: React.DragEvent, index: number) => {
    const targetBlock = resolvedLayout.blocks[index];
    if (
      targetBlock &&
      targetBlock.type === 'QUESTION' &&
      fieldsMap.get((targetBlock as CriterionQuestionBlock).fieldKey)?.type === 'file'
    ) {
      e.preventDefault();
      return;
    }

    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'BUTTON' ||
        target.isContentEditable)
    ) {
      e.preventDefault();
      return;
    }
    setDraggedBlockIndex(index);
    setDropIndex(null);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragEnd = () => {
    setDraggedBlockIndex(null);
    setDropIndex(null);
  };

  const handleCardDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedBlockIndex === null) {
      return;
    }

    const fileIndex = resolvedLayout.blocks.findIndex(
      (b) =>
        b.type === 'QUESTION' &&
        fieldsMap.get((b as CriterionQuestionBlock).fieldKey)?.type === 'file',
    );
    const maxDropIndex = fileIndex >= 0 ? fileIndex : resolvedLayout.blocks.length;

    const targetBlock = resolvedLayout.blocks[index];
    const isTargetFile =
      targetBlock?.type === 'QUESTION' &&
      fieldsMap.get((targetBlock as CriterionQuestionBlock).fieldKey)?.type === 'file';

    let targetDropIndex: number;
    if (isTargetFile) {
      targetDropIndex = index;
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      targetDropIndex = e.clientY < midY ? index : index + 1;
    }

    if (targetDropIndex > maxDropIndex) {
      targetDropIndex = maxDropIndex;
    }

    if (targetDropIndex !== dropIndex) {
      setDropIndex(targetDropIndex);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedBlockIndex === null || dropIndex === null) {
      handleDragEnd();
      return;
    }

    const fileIndex = resolvedLayout.blocks.findIndex(
      (b) =>
        b.type === 'QUESTION' &&
        fieldsMap.get((b as CriterionQuestionBlock).fieldKey)?.type === 'file',
    );
    const maxDropIndex = fileIndex >= 0 ? fileIndex : resolvedLayout.blocks.length;
    const clampedDropIndex = Math.min(dropIndex, maxDropIndex);

    let targetIndex = clampedDropIndex;
    if (draggedBlockIndex < clampedDropIndex) {
      targetIndex = clampedDropIndex - 1;
    }

    if (targetIndex !== draggedBlockIndex) {
      setFormLayout((prev) => {
        const blocks = [...prev.blocks];
        const [dragged] = blocks.splice(draggedBlockIndex, 1);
        blocks.splice(targetIndex, 0, dragged);
        return normalizeFormLayout({ version: 1, blocks }, fields);
      });
    }

    handleDragEnd();
  };

  const showIndicator =
    draggedBlockIndex !== null &&
    dropIndex !== null &&
    dropIndex !== draggedBlockIndex &&
    dropIndex !== draggedBlockIndex + 1;

  // Allow mouse wheel scrolling and edge auto-scrolling when holding a card
  useEffect(() => {
    if (draggedBlockIndex === null) {
      return;
    }

    let animId: number;
    let lastY: number | null = null;
    let lastX: number | null = null;

    const updateDropFromCoords = (clientX: number, clientY: number) => {
      const fileIndex = resolvedLayout.blocks.findIndex(
        (b) =>
          b.type === 'QUESTION' &&
          fieldsMap.get((b as CriterionQuestionBlock).fieldKey)?.type === 'file',
      );
      const maxDropIndex = fileIndex >= 0 ? fileIndex : resolvedLayout.blocks.length;

      const el = document.elementFromPoint(clientX, clientY)?.closest('[data-block-index]');
      if (el) {
        const idx = Number(el.getAttribute('data-block-index'));
        if (!Number.isNaN(idx)) {
          const rect = el.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          const targetDropIndex = Math.min(clientY < midY ? idx : idx + 1, maxDropIndex);
          setDropIndex(targetDropIndex);
          return;
        }
      }

      const allBlocks = document.querySelectorAll('[data-block-index]');
      if (allBlocks.length > 0) {
        const firstRect = allBlocks[0].getBoundingClientRect();
        if (clientY < firstRect.top) {
          setDropIndex(0);
          return;
        }
        const lastRect = allBlocks[allBlocks.length - 1].getBoundingClientRect();
        if (clientY > lastRect.bottom) {
          setDropIndex(maxDropIndex);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      window.scrollBy({ top: e.deltaY, behavior: 'auto' });
      updateDropFromCoords(e.clientX, e.clientY);
    };

    const handleGlobalDragOver = (e: DragEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const handleGlobalDragEnd = () => {
      setDraggedBlockIndex(null);
      setDropIndex(null);
    };

    const autoScrollLoop = () => {
      if (lastY !== null && lastX !== null) {
        const edgeSize = 100;
        const viewHeight = window.innerHeight;
        let speed = 0;
        if (lastY < edgeSize) {
          speed = -Math.ceil(((edgeSize - lastY) / edgeSize) * 15);
        } else if (lastY > viewHeight - edgeSize) {
          speed = Math.ceil(((lastY - (viewHeight - edgeSize)) / edgeSize) * 15);
        }
        if (speed !== 0) {
          window.scrollBy({ top: speed, behavior: 'auto' });
          updateDropFromCoords(lastX, lastY);
        }
      }
      animId = requestAnimationFrame(autoScrollLoop);
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('dragover', handleGlobalDragOver);
    window.addEventListener('dragend', handleGlobalDragEnd);
    animId = requestAnimationFrame(autoScrollLoop);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('dragover', handleGlobalDragOver);
      window.removeEventListener('dragend', handleGlobalDragEnd);
      cancelAnimationFrame(animId);
    };
  }, [draggedBlockIndex]);

  // Open Student View Preview in new tab (Google Forms style)
  const handleOpenPreviewTab = () => {
    openCriterionPreviewTab({
      fields,
      layout: resolvedLayout,
      criterionName: name || 'Tên tiêu chí',
      criterionDescription: description,
      isMandatory,
      maxScore: hasMaxScoreCap ? maxScore : (calculatedTheoreticalMax ?? 0),
      weight,
      scoring: { groups: scoringGroups },
      allowMultipleEvidence: fields.some((f) => f.type === 'file')
        ? allowMultipleEvidence
        : undefined,
      hasEvidence: fields.some((f) => f.type === 'file'),
    });
  };

  return (
    <div className="bg-bg flex flex-1 flex-col">
      {/* Top Header Bar: Back button, Score summary, Preview, Save, Template Actions */}
      <CriterionFormHeader
        ruleSetName={ruleSetName}
        versionNumber={versionNumber}
        isEditing={isEditing}
        isDirty={isDirty}
        canCreateTemplate={canCreateTemplate}
        isSavingTemplate={isSavingTemplate}
        isSubmitting={isSubmitting}
        onOpenTemplatePicker={onOpenTemplatePicker}
        onSaveAsTemplate={onSaveAsTemplate}
        onOpenPreview={handleOpenPreviewTab}
        onClose={onClose}
        onSubmit={onSubmit}
        onDelete={onDelete}
        hasMaxScoreCap={hasMaxScoreCap}
        maxScore={maxScore}
        calculatedTheoreticalMax={calculatedTheoreticalMax}
        weight={weight}
        setWeight={setWeight}
      />

      {/* Main Workspace */}
      <div className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 lg:flex-row lg:items-start">
          {/* Form Canvas */}
          <div
            className="flex-1 space-y-4"
            onDragOver={(e) => {
              if (draggedBlockIndex !== null) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
              }
            }}
            onDrop={handleDrop}
          >
            {/* Criterion Title & Description Card */}
            <div
              className="border-line rounded-xl border bg-white p-6 shadow-2xs"
              onDragOver={(e) => {
                if (draggedBlockIndex !== null) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropIndex !== 0) {
                    setDropIndex(0);
                  }
                }
              }}
              onDrop={handleDrop}
            >
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nhập tên tiêu chí"
                className="border-line text-accent focus:border-accent w-full border-b pb-2 text-xl font-bold tracking-tight transition outline-none placeholder:text-slate-400"
              />
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả tiêu chí hoặc hướng dẫn nộp minh chứng cho sinh viên..."
                className="focus:border-accent mt-3 w-full resize-y rounded-md border border-transparent bg-transparent py-1 text-xs leading-relaxed text-slate-600 transition outline-none placeholder:text-slate-400 hover:border-slate-200 focus:bg-slate-50 focus:p-2 focus:text-slate-900"
              />
              <div className="border-line mt-4 flex items-center justify-between border-t pt-3">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-slate-800">
                    Bắt buộc nộp tiêu chí này
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Sinh viên bắt buộc phải kê khai và hoàn thành tiêu chí này trong hồ sơ
                  </span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 select-none">
                  <span className="text-xs font-medium text-slate-600">Bắt buộc</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(isMandatory)}
                    onClick={() => setIsMandatory?.(!isMandatory)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                      isMandatory ? 'bg-accent' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none mt-0.5 inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        isMandatory ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </label>
              </div>
            </div>

            {/* Blocks List */}
            {resolvedLayout.blocks.map((block, idx) => {
              const fileIndex = resolvedLayout.blocks.findIndex(
                (b) =>
                  b.type === 'QUESTION' &&
                  fieldsMap.get((b as CriterionQuestionBlock).fieldKey)?.type === 'file',
              );
              const showTopIndicator = showIndicator && dropIndex === idx;
              const showBottomIndicator =
                showIndicator &&
                fileIndex < 0 &&
                idx === resolvedLayout.blocks.length - 1 &&
                dropIndex === resolvedLayout.blocks.length;

              const renderCard = () => {
                if (block.type === 'SECTION') {
                  const sectionBlock = block as CriterionSectionBlock;
                  return (
                    <FormSectionCard
                      block={sectionBlock}
                      isActive={activeBlockId === sectionBlock.id}
                      isDragging={draggedBlockIndex === idx}
                      onSelect={() => setActiveBlockId(sectionBlock.id)}
                      onUpdate={(up) => handleUpdateBlock(up)}
                      onDelete={() => handleDeleteBlock(sectionBlock.id)}
                      onDragStart={(e) => handleDragStart(e, idx)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleCardDragOver(e, idx)}
                      onDrop={handleDrop}
                    />
                  );
                }

                if (block.type === 'TEXT') {
                  const textBlock = block as CriterionTextBlock;
                  return (
                    <FormTextBlock
                      block={textBlock}
                      isActive={activeBlockId === textBlock.id}
                      isDragging={draggedBlockIndex === idx}
                      onSelect={() => setActiveBlockId(textBlock.id)}
                      onUpdate={(up) => handleUpdateBlock(up)}
                      onDelete={() => handleDeleteBlock(textBlock.id)}
                      onDragStart={(e) => handleDragStart(e, idx)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleCardDragOver(e, idx)}
                      onDrop={handleDrop}
                    />
                  );
                }

                const questionBlock = block as CriterionQuestionBlock;
                const field = fieldsMap.get(questionBlock.fieldKey);
                if (!field) {
                  return null;
                }

                const group = scoringGroupsByFieldKey.get(field.key);

                return (
                  <QuestionCard
                    block={questionBlock}
                    field={field}
                    allFields={fields}
                    scoringGroup={group}
                    isActive={activeBlockId === questionBlock.id}
                    isDragging={draggedBlockIndex === idx}
                    onSelect={() => setActiveBlockId(questionBlock.id)}
                    onUpdateField={handleUpdateField}
                    onUpdateBlock={(up) => handleUpdateBlock(up)}
                    onUpdateScoringGroup={handleUpdateScoringGroup}
                    onRemoveScoringGroup={() => handleRemoveScoringGroup(field.key)}
                    onDuplicate={() => handleDuplicateQuestion(questionBlock)}
                    onDelete={() => handleDeleteQuestion(questionBlock)}
                    onDragStart={(e) => handleDragStart(e, idx)}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => handleCardDragOver(e, idx)}
                    onDrop={handleDrop}
                  />
                );
              };

              const cardContent = renderCard();
              if (!cardContent) {
                return null;
              }

              return (
                <div
                  key={block.id}
                  data-block-index={idx}
                  className="relative"
                  onDragOver={(e) => handleCardDragOver(e, idx)}
                  onDrop={handleDrop}
                >
                  {showTopIndicator && <DropIndicator position="top" />}
                  {cardContent}
                  {showBottomIndicator && <DropIndicator position="bottom" />}
                </div>
              );
            })}

            {resolvedLayout.blocks.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-2xs">
                <p className="text-xs text-slate-500">Tiêu chí chưa có quy tắc chấm điểm nào.</p>
                <button
                  type="button"
                  onClick={handleAddQuestion}
                  className="bg-accent hover:bg-accent-strong mt-3 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs transition active:scale-98"
                >
                  + Thêm quy tắc chấm điểm.
                </button>
              </div>
            )}
          </div>

          {/* Floating / Sticky Toolbar (Vertically Centered) */}
          <div className="sticky top-1/2 z-30 flex -translate-y-1/2 justify-center lg:block">
            <FormBuilderToolbar onAddQuestion={handleAddQuestion} />
          </div>
        </div>
      </div>

      {/* Confirmation Modal for destructive question deletion */}
      <ConfirmationModal
        isOpen={Boolean(pendingDeleteBlock)}
        onClose={() => setPendingDeleteBlock(null)}
        onConfirm={() => {
          if (pendingDeleteBlock) {
            executeDeleteQuestion(pendingDeleteBlock.block, true);
            setPendingDeleteBlock(null);
          }
        }}
        variant="danger"
        title="Xóa quy tắc có ràng buộc điểm"
        description={pendingDeleteBlock?.warningMessage ?? ''}
        confirmText="Xác nhận xóa"
        cancelText="Hủy bỏ"
      />
    </div>
  );
}
