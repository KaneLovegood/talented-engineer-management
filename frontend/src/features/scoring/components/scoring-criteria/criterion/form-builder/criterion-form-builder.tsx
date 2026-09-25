'use client';

import { ChevronDown, CloudUpload, GripVertical } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';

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
  setHasMaxScoreCap: _setHasMaxScoreCap,
  setIsMandatory,
  setAllowMultipleEvidence,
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
  const [highlightEvidenceCard, setHighlightEvidenceCard] = useState(false);
  const [evidenceTitle, setEvidenceTitle] = useState('Tệp minh chứng');
  const [allowSpecificTypes, setAllowSpecificTypes] = useState(true);
  const [allowedFileTypes, setAllowedFileTypes] = useState<string[]>(['pdf', 'image']);
  const evidenceCardRef = useRef<HTMLDivElement>(null);
  const [pendingDeleteBlock, setPendingDeleteBlock] = useState<{
    block: CriterionQuestionBlock;
    warningMessage: string;
  } | null>(null);

  const handleScrollToEvidence = () => {
    if (evidenceCardRef.current) {
      evidenceCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightEvidenceCard(true);
      setTimeout(() => setHighlightEvidenceCard(false), 1600);
    }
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
      allowMultipleEvidence,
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
            {/* Evidence Configuration Card (Google Forms Style) */}
            <div
              ref={evidenceCardRef}
              className={`relative rounded-xl border bg-white p-5 transition-all duration-300 sm:p-6 ${
                highlightEvidenceCard
                  ? 'border-accent ring-accent/20 ring-2'
                  : 'border-line border-l-4 border-l-accent shadow-2xs'
              }`}
            >
              {/* Drag handle dots at top */}
              <div className="mb-2 flex items-center justify-center">
                <div
                  title="Khối tệp minh chứng"
                  className="flex items-center justify-center text-slate-400"
                >
                  <GripVertical className="size-4 rotate-90" />
                </div>
              </div>

              {/* Row 1: Question title input + Type selector */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex-1">
                  <input
                    type="text"
                    value={evidenceTitle}
                    onChange={(e) => setEvidenceTitle(e.target.value)}
                    placeholder="Tên câu hỏi / Tiêu đề minh chứng"
                    className="focus:border-accent w-full rounded-t-sm border-b-2 border-slate-300 bg-slate-100/70 px-3.5 py-2.5 text-base font-semibold text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 focus:bg-slate-100 focus:outline-none"
                  />
                </div>
                <div className="shrink-0">
                  <div className="flex h-11 items-center justify-between gap-2.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 shadow-2xs select-none">
                    <div className="flex items-center gap-2">
                      <CloudUpload className="size-4 text-slate-600" />
                      <span>Tải tệp lên</span>
                    </div>
                    <ChevronDown className="size-3.5 text-slate-400" />
                  </div>
                </div>
              </div>

              {/* Form settings options */}
              <div className="mt-5 space-y-4 text-xs">
                {/* Specific file types toggle */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">
                      Chỉ cho phép các loại tệp cụ thể
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={allowSpecificTypes}
                      onClick={() => setAllowSpecificTypes(!allowSpecificTypes)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                        allowSpecificTypes ? 'bg-accent' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                          allowSpecificTypes ? 'translate-x-4.5' : 'translate-x-0.5'
                        } mt-0.5`}
                      />
                    </button>
                  </div>

                  {allowSpecificTypes && (
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 pt-1 text-slate-700">
                      {[
                        { id: 'doc', label: 'Tài liệu (DOC, DOCX)' },
                        { id: 'slide', label: 'Bản trình bày' },
                        { id: 'sheet', label: 'Bảng tính (XLS, XLSX)' },
                        { id: 'drawing', label: 'Bản vẽ' },
                        { id: 'pdf', label: 'PDF' },
                        { id: 'image', label: 'Hình ảnh (PNG, JPG)' },
                        { id: 'video', label: 'Video' },
                        { id: 'audio', label: 'Âm thanh' },
                      ].map((t) => (
                        <label
                          key={t.id}
                          className="flex cursor-pointer items-center gap-2.5 select-none"
                        >
                          <input
                            type="checkbox"
                            checked={allowedFileTypes.includes(t.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAllowedFileTypes([...allowedFileTypes, t.id]);
                              } else {
                                setAllowedFileTypes(allowedFileTypes.filter((x) => x !== t.id));
                              }
                            }}
                            className="accent-accent size-4 rounded"
                          />
                          <span>{t.label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                {/* Max files & Max file size */}
                <div className="flex flex-col gap-3.5 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between sm:justify-start sm:gap-14">
                    <span className="text-xs font-medium text-slate-700">
                      Số lượng tệp tối đa
                    </span>
                    <div className="relative">
                      <select
                        value={allowMultipleEvidence ? '5' : '1'}
                        onChange={(e) => setAllowMultipleEvidence(e.target.value !== '1')}
                        className="cursor-pointer border-b border-slate-300 bg-transparent py-1 pr-6 pl-1 text-xs font-medium text-slate-900 outline-none hover:border-slate-500"
                      >
                        <option value="1">1</option>
                        <option value="5">5</option>
                        <option value="10">10</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-0.5 top-1.5 size-3.5 text-slate-500" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-start sm:gap-14">
                    <span className="text-xs font-medium text-slate-700">
                      Kích thước tệp tối đa
                    </span>
                    <div className="relative">
                      <select
                        defaultValue="10 MB"
                        className="cursor-pointer border-b border-slate-300 bg-transparent py-1 pr-6 pl-1 text-xs font-medium text-slate-900 outline-none hover:border-slate-500"
                      >
                        <option value="10 MB">10 MB</option>
                        <option value="20 MB">20 MB</option>
                        <option value="50 MB">50 MB</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-0.5 top-1.5 size-3.5 text-slate-500" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Action Controls (Google Forms Style) */}
              <div className="border-line mt-6 flex items-center justify-end gap-2 border-t pt-4">
                <div className="mx-1 h-5 w-px bg-slate-200" />

                <label className="flex cursor-pointer items-center gap-2.5 select-none">
                  <span className="text-xs font-medium text-slate-700">Bắt buộc</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(isMandatory)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsMandatory(!isMandatory);
                    }}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                      isMandatory ? 'bg-accent' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        isMandatory ? 'translate-x-4.5' : 'translate-x-0.5'
                      } mt-0.5`}
                    />
                  </button>
                </label>
              </div>
            </div>
          </div>

          {/* Floating / Sticky Toolbar */}
          <div className="sticky top-20 flex justify-center lg:block">
            <FormBuilderToolbar
              onAddQuestion={handleAddQuestion}
              onAddSection={handleAddSection}
              onAddText={handleAddText}
              onAddEvidence={handleScrollToEvidence}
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
