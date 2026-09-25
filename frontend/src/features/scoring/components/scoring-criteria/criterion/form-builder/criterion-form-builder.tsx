'use client';

import React, { useMemo, useState } from 'react';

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

import { CriterionFormHeader } from './criterion-form-header';
import { FormBuilderToolbar } from './form-builder-toolbar';
import { generateBlockId, normalizeFormLayout, slugifyKey } from './form-layout.adapter';
import { FormSectionCard } from './form-section-card';
import { FormTextBlock } from './form-text-block';
import { QuestionCard } from './question-card';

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
  canCreateTemplate: boolean;
  isSavingTemplate: boolean;
  isSubmitting: boolean;
  onOpenTemplatePicker: () => void;
  onSaveAsTemplate: () => void;
  onClose: () => void;
  onSubmit: (e?: React.FormEvent | React.MouseEvent) => void;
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
  isEditing,
  isMandatory,
  isSavingTemplate,
  isSubmitting,
  maxScore,
  name,
  onClose,
  onOpenTemplatePicker,
  onSaveAsTemplate,
  onSubmit,
  ruleSetName,
  setDescription,
  setFields,
  setFormLayout,
  setHasEvidence: _externalSetHasEvidence,
  setHasMaxScoreCap: _setHasMaxScoreCap,
  setIsMandatory: _setIsMandatory,
  setAllowMultipleEvidence: _setAllowMultipleEvidence,
  setMaxScore: _setMaxScore,
  setName,
  setScoringGroups,
  setWeight: _setWeight,
  scoringGroups,
  versionNumber,
  weight,
}: CriterionFormBuilderProps) {
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [draggedBlockIndex, setDraggedBlockIndex] = useState<number | null>(null);
  const [pendingDeleteBlock, setPendingDeleteBlock] = useState<{
    block: CriterionQuestionBlock;
    warningMessage: string;
  } | null>(null);

  const handleAddFileQuestion = () => {
    const fileCount = fields.filter((f) => f.type === 'file').length + 1;
    const newKey = `FILE_${Date.now().toString(36).toUpperCase()}`;
    const newField: AchievementAttributeField = {
      key: newKey,
      label: fileCount === 1 ? 'Tệp minh chứng' : `Tệp minh chứng ${fileCount}`,
      type: 'file',
      required: false,
      validation: {
        maxFiles: 1,
        maxFileSizeMb: 10,
        allowedFileTypes: ['pdf', 'image'],
      },
    };

    const newBlock: CriterionQuestionBlock = {
      id: `block_${Date.now()}`,
      type: 'QUESTION',
      fieldKey: newKey,
      control: 'default',
      description: '',
    };

    setFields((prev) => [...prev, newField]);
    setFormLayout((prev) => ({
      version: 1,
      blocks: [...prev.blocks, newBlock],
    }));

    setActiveBlockId(newBlock.id);
  };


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

  // Update a single field
  const handleUpdateField = (updatedField: AchievementAttributeField) => {
    setFields((prev) => prev.map((f) => (f.key === updatedField.key ? updatedField : f)));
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
    const label = `Quy tắc ${fields.length + 1}`;
    const key = generateUniqueFieldKey(label);
    const newField: AchievementAttributeField = {
      key,
      label,
      type: 'text',
      required: false,
    };
    const blockId = generateBlockId('blk_q');
    const newBlock: CriterionQuestionBlock = {
      id: blockId,
      type: 'QUESTION',
      fieldKey: key,
      control: 'default',
    };

    setFields((prev) => [...prev, newField]);
    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      return {
        version: 1,
        blocks: [...normalized.blocks, newBlock],
      };
    });
    setActiveBlockId(blockId);
  };

  // Add Section
  const handleAddSection = () => {
    const blockId = generateBlockId('blk_sec');
    const newSection: CriterionSectionBlock = {
      id: blockId,
      type: 'SECTION',
      title: 'Phần mới không có tiêu đề',
      description: '',
    };

    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      return {
        version: 1,
        blocks: [...normalized.blocks, newSection],
      };
    });
    setActiveBlockId(blockId);
  };

  // Add Text Block
  const handleAddText = () => {
    const blockId = generateBlockId('blk_txt');
    const newTextBlock: CriterionTextBlock = {
      id: blockId,
      type: 'TEXT',
      title: 'Tiêu đề ghi chú',
      description: 'Nội dung hướng dẫn hoặc ghi chú thêm cho sinh viên.',
    };

    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      return {
        version: 1,
        blocks: [...normalized.blocks, newTextBlock],
      };
    });
    setActiveBlockId(blockId);
  };

  // Duplicate Question
  const handleDuplicateQuestion = (block: CriterionQuestionBlock) => {
    const sourceField = fieldsMap.get(block.fieldKey);
    if (!sourceField) {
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

    setFields((prev) => [...prev, newField]);
    setFormLayout((prev) => {
      const normalized = normalizeFormLayout(prev, fields);
      const insertIndex = normalized.blocks.findIndex((b) => b.id === block.id);
      const nextBlocks = [...normalized.blocks];
      if (insertIndex >= 0) {
        nextBlocks.splice(insertIndex + 1, 0, newBlock);
      } else {
        nextBlocks.push(newBlock);
      }
      return {
        version: 1,
        blocks: nextBlocks,
      };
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
  const handleDragStart = (index: number) => {
    setDraggedBlockIndex(index);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (targetIndex: number) => {
    if (draggedBlockIndex === null || draggedBlockIndex === targetIndex) {
      return;
    }

    setFormLayout((prev) => {
      const blocks = [...prev.blocks];
      const [dragged] = blocks.splice(draggedBlockIndex, 1);
      blocks.splice(targetIndex, 0, dragged);
      return {
        version: 1,
        blocks,
      };
    });

    setDraggedBlockIndex(null);
  };

  // Open Student View Preview in new tab (Google Forms style)
  const handleOpenPreviewTab = () => {
    const previewData = {
      fields,
      layout: resolvedLayout,
      criterionName: name || 'Tên tiêu chí',
      criterionDescription: description,
      isMandatory,
      maxScore: hasMaxScoreCap ? maxScore : (calculatedTheoreticalMax ?? 0),
      weight,
      allowMultipleEvidence: fields.some((f) => f.type === 'file')
        ? allowMultipleEvidence
        : undefined,
      hasEvidence: fields.some((f) => f.type === 'file'),
      timestamp: Date.now(),
    };

    try {
      localStorage.setItem('kstn_criterion_preview_draft', JSON.stringify(previewData));
    } catch {
      // Storage unavailable or quota exceeded
    }

    window.open('/preview/criterion', '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="bg-bg flex flex-1 flex-col">
      {/* Top Header Bar: Back button, Score summary, Preview, Save, Template Actions */}
      <CriterionFormHeader
        ruleSetName={ruleSetName}
        versionNumber={versionNumber}
        isEditing={isEditing}
        canCreateTemplate={canCreateTemplate}
        isSavingTemplate={isSavingTemplate}
        isSubmitting={isSubmitting}
        onOpenTemplatePicker={onOpenTemplatePicker}
        onSaveAsTemplate={onSaveAsTemplate}
        onOpenPreview={handleOpenPreviewTab}
        onClose={onClose}
        onSubmit={onSubmit}
        hasMaxScoreCap={hasMaxScoreCap}
        maxScore={maxScore}
        calculatedTheoreticalMax={calculatedTheoreticalMax}
        weight={weight}
      />

      {/* Main Workspace */}
      <div className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-6 lg:flex-row lg:items-start">
          {/* Form Canvas */}
          <div className="flex-1 space-y-4">
            {/* Criterion Title & Description Card */}
            <div className="border-line rounded-xl border bg-white p-6 shadow-2xs">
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
            </div>

            {/* Blocks List */}
            {resolvedLayout.blocks.map((block, idx) => {
              if (block.type === 'SECTION') {
                const sectionBlock = block as CriterionSectionBlock;
                return (
                  <FormSectionCard
                    key={sectionBlock.id}
                    block={sectionBlock}
                    isActive={activeBlockId === sectionBlock.id}
                    onSelect={() => setActiveBlockId(sectionBlock.id)}
                    onUpdate={(up) => handleUpdateBlock(up)}
                    onDelete={() => handleDeleteBlock(sectionBlock.id)}
                    onDragStart={() => handleDragStart(idx)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(idx)}
                  />
                );
              }

              if (block.type === 'TEXT') {
                const textBlock = block as CriterionTextBlock;
                return (
                  <FormTextBlock
                    key={textBlock.id}
                    block={textBlock}
                    isActive={activeBlockId === textBlock.id}
                    onSelect={() => setActiveBlockId(textBlock.id)}
                    onUpdate={(up) => handleUpdateBlock(up)}
                    onDelete={() => handleDeleteBlock(textBlock.id)}
                    onDragStart={() => handleDragStart(idx)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(idx)}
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
                  key={questionBlock.id}
                  block={questionBlock}
                  field={field}
                  allFields={fields}
                  scoringGroup={group}
                  isActive={activeBlockId === questionBlock.id}
                  onSelect={() => setActiveBlockId(questionBlock.id)}
                  onUpdateField={handleUpdateField}
                  onUpdateBlock={(up) => handleUpdateBlock(up)}
                  onUpdateScoringGroup={handleUpdateScoringGroup}
                  onRemoveScoringGroup={() => handleRemoveScoringGroup(field.key)}
                  onDuplicate={() => handleDuplicateQuestion(questionBlock)}
                  onDelete={() => handleDeleteQuestion(questionBlock)}
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={handleDragOver}
                  onDrop={() => handleDrop(idx)}
                />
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

          {/* Floating / Sticky Toolbar */}
          <div className="sticky top-20 flex justify-center lg:block">
            <FormBuilderToolbar
              onAddQuestion={handleAddQuestion}
              onAddSection={handleAddSection}
              onAddText={handleAddText}
              onAddEvidence={handleAddFileQuestion}
            />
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
