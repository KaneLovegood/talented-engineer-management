'use client';

import { Calendar, Check, Copy, HelpCircle, Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Switch } from '@/components/ui/switch';
import type {
  AchievementAttributeField,
  AttributeFieldType,
} from '@/features/achievements/types/achievement.types';
import type {
  CriterionQuestionBlock,
  QuestionControl,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';
import { isOtherOptionValue } from '@/features/scoring/utils/criterion-scoring';
import { normalizeExclusivePairs } from '@/features/scoring/utils/exclusive-options';
import { notification } from '@/lib/notification';

import {
  GoogleFormCard,
  GoogleFormFilledInput,
  GoogleFormUnderlineInput,
} from './builder/ui/google-form-primitives';
import { QuestionCardPreview } from './question-card-preview';
import { QuestionOptionsEditor } from './question-options-editor';
import { QuestionScoringPanel } from './question-scoring-panel';
import { QuestionTypePicker } from './question-type-picker';

const FILE_TYPE_OPTIONS = [
  { id: 'document', label: 'Tài liệu (DOC, DOCX)' },
  { id: 'presentation', label: 'Bản trình bày' },
  { id: 'spreadsheet', label: 'Bảng tính (XLS, XLSX)' },
  { id: 'drawing', label: 'Bản vẽ' },
  { id: 'pdf', label: 'PDF' },
  { id: 'image', label: 'Hình ảnh (PNG, JPG)' },
  { id: 'video', label: 'Video' },
  { id: 'audio', label: 'Âm thanh' },
];

export interface QuestionCardProps {
  block: CriterionQuestionBlock;
  field: AchievementAttributeField;
  allFields: AchievementAttributeField[];
  scoringGroup: ScoringGroup | undefined;
  isActive: boolean;
  onSelect: () => void;
  onUpdateField: (updatedField: AchievementAttributeField) => void;
  onUpdateBlock: (updatedBlock: CriterionQuestionBlock) => void;
  onUpdateScoringGroup: (group: ScoringGroup) => void;
  onRemoveScoringGroup: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  isDragging?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

export function QuestionCard({
  allFields,
  block,
  field,
  isActive,
  isDragging,
  onDelete,
  onDragEnd,
  onDragOver,
  onDragStart,
  onDrop,
  onDuplicate,
  onRemoveScoringGroup,
  onSelect,
  onUpdateBlock,
  onUpdateField,
  onUpdateScoringGroup,
  scoringGroup,
}: QuestionCardProps) {
  const [isHandleHovered, setIsHandleHovered] = useState(false);
  const canDrag = field.type !== 'file' && (isHandleHovered || Boolean(isDragging));
  const [showValidationSettings, setShowValidationSettings] = useState(false);
  const [pendingTypeChange, setPendingTypeChange] = useState<{
    type: AttributeFieldType;
    control: QuestionControl;
  } | null>(null);
  const [pendingExclusiveA, setPendingExclusiveA] = useState('');
  const [pendingExclusiveB, setPendingExclusiveB] = useState('');
  const [showPairCreator, setShowPairCreator] = useState(false);

  const validationSummaryParts = useMemo(() => {
    const v = field.validation;
    if (!v) {
      return [];
    }
    const parts: string[] = [];
    if (v.min !== undefined && v.min !== null) {
      parts.push(`≥ ${v.min}`);
    }
    if (v.max !== undefined && v.max !== null) {
      parts.push(`≤ ${v.max}`);
    }
    if (v.step !== undefined && v.step !== null) {
      parts.push(`bước: ${v.step}`);
    }
    if (v.integer) {
      parts.push('số nguyên');
    }
    return parts;
  }, [field.validation]);

  const handleSaveValidation = () => {
    const val = field.validation;
    if (val) {
      if (
        val.min !== undefined &&
        val.min !== null &&
        val.max !== undefined &&
        val.max !== null &&
        val.min > val.max
      ) {
        notification.error('Giá trị tối thiểu không được lớn hơn giá trị tối đa.');
        return;
      }
      if (val.step !== undefined && val.step !== null && val.step <= 0) {
        notification.error('Bước nhảy phải lớn hơn 0.');
        return;
      }
      if (
        val.integer &&
        val.step !== undefined &&
        val.step !== null &&
        !Number.isInteger(val.step)
      ) {
        notification.error('Bước nhảy phải là số nguyên dương khi chọn số nguyên.');
        return;
      }
    }
    notification.success('Đã lưu giới hạn giá trị.');
    setShowValidationSettings(false);
  };

  const titleInputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isActive) {
      const timer = setTimeout(() => {
        if (titleInputRef.current) {
          titleInputRef.current.focus();
          if (field.label.startsWith('Quy tắc ')) {
            titleInputRef.current.select();
          }
        }
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isActive, field.label]);

  const control = block.control ?? (field.type === 'select' ? 'radio' : 'default');

  const applyTypeChange = (newType: AttributeFieldType, newControl: QuestionControl) => {
    let options: string[] | undefined;
    if (newType === 'select') {
      options =
        field.options && field.options.length > 0 ? field.options : ['Lựa chọn 1', 'Lựa chọn 2'];
    }

    let validation = field.validation;
    if (newType === 'file') {
      validation = {
        ...validation,
        maxFiles: validation?.maxFiles ?? 1,
        maxFileSizeMb: validation?.maxFileSizeMb ?? 10,
        allowedFileTypes: validation?.allowedFileTypes ?? ['pdf', 'image'],
      };
    }

    const updatedField: AchievementAttributeField = {
      ...field,
      type: newType,
      options,
      validation,
    };

    const updatedBlock: CriterionQuestionBlock = {
      ...block,
      control: newControl,
    };

    onUpdateField(updatedField);
    onUpdateBlock(updatedBlock);
  };

  const handleTypeChange = (newType: AttributeFieldType, newControl: QuestionControl) => {
    if (field.type === newType && control === newControl) {
      return;
    }

    // Check if moving away from scorable type with active rules
    const isCurrentlyScorable = field.type === 'number' || field.type === 'select';
    const isNewTypeScorable = newType === 'number' || newType === 'select';

    if (isCurrentlyScorable && !isNewTypeScorable && scoringGroup) {
      setPendingTypeChange({ type: newType, control: newControl });
      return;
    }

    applyTypeChange(newType, newControl);
  };

  const handleConfirmTypeChange = () => {
    if (!pendingTypeChange) {
      return;
    }
    onRemoveScoringGroup();
    applyTypeChange(pendingTypeChange.type, pendingTypeChange.control);
    setPendingTypeChange(null);
  };

  const handleOptionsChange = (newOptions: string[]) => {
    const prunedPairs = normalizeExclusivePairs(field.validation?.exclusivePairs, newOptions);
    const currentPairs = field.validation?.exclusivePairs ?? [];
    const pairsChanged =
      JSON.stringify(prunedPairs) !== JSON.stringify(normalizeExclusivePairs(currentPairs));
    onUpdateField({
      ...field,
      options: newOptions,
      validation: pairsChanged
        ? {
            ...field.validation,
            exclusivePairs: prunedPairs.length > 0 ? prunedPairs : undefined,
          }
        : field.validation,
    });

    // If scoring group has tiers by optionValue, sync options.
    // Tier "Khác" (mục khác) không nằm trong options nên luôn giữ lại.
    if (scoringGroup?.method === 'TIERS' && scoringGroup.tiers) {
      const allowed = new Set(newOptions);
      const cleanedTiers = scoringGroup.tiers.filter(
        (t) => !t.optionValue || allowed.has(t.optionValue) || isOtherOptionValue(t.optionValue),
      );
      onUpdateScoringGroup({
        ...scoringGroup,
        tiers: cleanedTiers,
      });
    }
  };

  const handleAddExclusivePair = (left: string, right: string) => {
    const next = normalizeExclusivePairs(
      [...(field.validation?.exclusivePairs ?? []), [left, right]],
      field.options ?? [],
    );
    onUpdateField({
      ...field,
      validation: {
        ...field.validation,
        exclusivePairs: next,
      },
    });
  };

  const handleRemoveExclusivePair = (left: string, right: string) => {
    const keyOf = (a: string, b: string) => [a, b].sort().join('|||');
    const target = keyOf(left, right);
    const next = normalizeExclusivePairs(field.validation?.exclusivePairs).filter(
      (pair) => keyOf(pair[0], pair[1]) !== target,
    );
    onUpdateField({
      ...field,
      validation: {
        ...field.validation,
        exclusivePairs: next.length > 0 ? next : undefined,
      },
    });
  };

  return (
    <GoogleFormCard
      ref={cardRef}
      isActive={isActive}
      isDragging={isDragging}
      showDragHandle={field.type !== 'file'}
      draggable={canDrag}
      ariaLabel={`Quy tắc: ${field.label || 'Chưa đặt tên'}`}
      onSelect={onSelect}
      onDragHandleEnter={() => setIsHandleHovered(true)}
      onDragHandleLeave={() => setIsHandleHovered(false)}
      onDragHandleMouseDown={() => setIsHandleHovered(true)}
      onDragStart={onDragStart}
      onDragEnd={(e) => {
        setIsHandleHovered(false);
        onDragEnd?.(e);
      }}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {isActive ? (
        /* Active Editor Mode */
        <div className="space-y-4">
          {/* Row 1: Rule Title & Type Picker (Google Forms style) */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <GoogleFormFilledInput
                ref={titleInputRef}
                type="text"
                value={field.label}
                onChange={(e) => onUpdateField({ ...field, label: e.target.value })}
                placeholder="Tên quy tắc"
                aria-label="Tên quy tắc"
              />
            </div>
            <div className="shrink-0">
              <QuestionTypePicker
                currentType={field.type}
                currentControl={control}
                onChange={handleTypeChange}
                disabled={field.type === 'file'}
              />
            </div>
          </div>

          {/* Description / Instructions */}
          <div>
            <GoogleFormUnderlineInput
              type="text"
              value={block.description ?? ''}
              onChange={(e) => onUpdateBlock({ ...block, description: e.target.value })}
              placeholder="Thêm gợi ý hoặc hướng dẫn cho quy tắc này..."
              aria-label="Mô tả quy tắc"
              subtleRestingLine
              className="text-fg-muted focus:text-fg text-[13px]"
            />
          </div>

          {/* Options Editor (for select types) */}
          {field.type === 'select' && (
            <div className="pt-1">
              <QuestionOptionsEditor
                options={field.options ?? []}
                control={control}
                isMultiSelect={Boolean(
                  field.validation?.maxSelect &&
                  (field.validation.maxSelect > 1 || field.validation.maxSelect === 0),
                )}
                allowOther={Boolean(field.validation?.allowOther)}
                onToggleAllowOther={(allow) =>
                  onUpdateField({
                    ...field,
                    validation: {
                      ...field.validation,
                      allowOther: allow,
                    },
                  })
                }
                onChangeOptions={handleOptionsChange}
              />

              {control === 'radio' &&
                (() => {
                  const optionCount = field.options?.length ?? 0;
                  const maxSelect = field.validation?.maxSelect;
                  const isUnlimited = maxSelect === 0;
                  const isOverLimit =
                    typeof maxSelect === 'number' &&
                    maxSelect > 1 &&
                    optionCount > 0 &&
                    maxSelect > optionCount;
                  return (
                    <div className="text-fg-muted flex flex-wrap items-center gap-3 pt-3.5 text-xs">
                      <span className="text-fg font-medium">Số câu được chọn tối đa:</span>
                      <input
                        type="number"
                        min={1}
                        max={Math.max(optionCount, 1)}
                        disabled={isUnlimited}
                        value={isUnlimited ? '' : (maxSelect ?? 1)}
                        placeholder={isUnlimited ? '∞' : undefined}
                        aria-invalid={isOverLimit}
                        title={
                          isOverLimit
                            ? `Số câu được chọn vượt quá số đáp án hiện có (${optionCount})`
                            : undefined
                        }
                        onChange={(e) => {
                          if (e.target.value === '') {
                            onUpdateField({
                              ...field,
                              validation: { ...field.validation, maxSelect: undefined },
                            });
                            return;
                          }
                          const val = Math.floor(Number(e.target.value));
                          if (Number.isNaN(val)) {
                            return;
                          }
                          onUpdateField({
                            ...field,
                            validation: {
                              ...field.validation,
                              maxSelect: val <= 1 ? undefined : val,
                            },
                          });
                        }}
                        className={`bg-surface text-fg focus:border-accent disabled:bg-surface-2 disabled:text-fg-subtle h-8 w-20 rounded-md border px-2.5 text-xs transition outline-none disabled:cursor-not-allowed ${
                          isOverLimit
                            ? 'border-danger focus:border-danger'
                            : 'border-line/80 hover:border-line-strong'
                        }`}
                      />
                      <label className="text-fg flex cursor-pointer items-center gap-1.5 select-none">
                        <input
                          type="checkbox"
                          checked={isUnlimited}
                          onChange={(e) =>
                            onUpdateField({
                              ...field,
                              validation: {
                                ...field.validation,
                                maxSelect: e.target.checked ? 0 : undefined,
                              },
                            })
                          }
                          className="accent-accent size-3.5"
                        />
                        <span>Không giới hạn</span>
                      </label>
                      {isOverLimit ? (
                        <span className="text-danger text-xs font-medium">
                          * Số câu được chọn ({maxSelect}) vượt quá số đáp án hiện có ({optionCount}
                          ). Vui lòng giảm số câu hoặc thêm đáp án trước khi lưu.
                        </span>
                      ) : (
                        typeof maxSelect === 'number' &&
                        maxSelect > 1 && (
                          <span className="text-warn text-xs">
                            * Cho phép chọn tối đa {maxSelect} câu trả lời đồng thời.
                          </span>
                        )
                      )}
                    </div>
                  );
                })()}

              {control === 'radio' &&
                (() => {
                  const options = field.options ?? [];
                  const multiSelect = field.validation?.maxSelect;
                  const isMulti =
                    multiSelect !== undefined && (multiSelect === 0 || multiSelect > 1);
                  if (!isMulti || options.length < 2) {
                    return null;
                  }
                  const pairs = normalizeExclusivePairs(field.validation?.exclusivePairs, options);
                  const pairExists = (a: string, b: string) => {
                    const key = [a, b].sort().join('|||');
                    return pairs.some((p) => [p[0], p[1]].sort().join('|||') === key);
                  };
                  const canAddPair =
                    pendingExclusiveA !== '' &&
                    pendingExclusiveB !== '' &&
                    pendingExclusiveA !== pendingExclusiveB &&
                    !pairExists(pendingExclusiveA, pendingExclusiveB);
                  return (
                    <div className="text-fg-muted space-y-2 pt-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-fg font-medium">Đáp án loại trừ lẫn nhau:</span>
                        {!showPairCreator && (
                          <button
                            type="button"
                            onClick={() => setShowPairCreator(true)}
                            className="border-line/80 bg-surface text-fg-muted hover:border-line-strong hover:text-fg inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed px-2.5 py-1 text-xs font-medium transition"
                          >
                            <Plus className="size-3" aria-hidden="true" />
                            <span>Thêm cặp</span>
                          </button>
                        )}
                      </div>
                      {pairs.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {pairs.map(([a, b]) => (
                            <span
                              key={`${a}|||${b}`}
                              className="border-line/70 bg-surface-2/70 text-fg inline-flex items-center gap-1.5 rounded-full border py-1 pr-1.5 pl-2.5 text-xs font-medium"
                            >
                              <span className="max-w-40 truncate" title={a}>
                                {a}
                              </span>
                              <Plus className="text-fg-subtle size-3 shrink-0" aria-hidden="true" />
                              <span className="max-w-40 truncate" title={b}>
                                {b}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveExclusivePair(a, b)}
                                title={`Xóa cặp loại trừ ${a} + ${b}`}
                                className="text-fg-subtle hover:bg-surface-3 hover:text-fg grid size-5 cursor-pointer place-items-center rounded-full transition"
                              >
                                <X className="size-3" aria-hidden="true" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                      {showPairCreator && (
                        <div className="border-line/70 bg-surface-2/40 space-y-1.5 rounded-lg border p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={pendingExclusiveA}
                              onChange={(e) => setPendingExclusiveA(e.target.value)}
                              className="border-line/80 bg-surface text-fg focus:border-accent h-8 max-w-44 truncate rounded-md border px-2 text-xs outline-none"
                            >
                              <option value="">Chọn đáp án…</option>
                              {options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <span className="text-fg-subtle font-bold">+</span>
                            <select
                              value={pendingExclusiveB}
                              onChange={(e) => setPendingExclusiveB(e.target.value)}
                              className="border-line/80 bg-surface text-fg focus:border-accent h-8 max-w-44 truncate rounded-md border px-2 text-xs outline-none"
                            >
                              <option value="">Chọn đáp án…</option>
                              {options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!canAddPair}
                              onClick={() => {
                                handleAddExclusivePair(pendingExclusiveA, pendingExclusiveB);
                                setPendingExclusiveA('');
                                setPendingExclusiveB('');
                                setShowPairCreator(false);
                              }}
                              className="border-line/80 bg-surface text-fg hover:bg-surface-2 inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="size-3.5" aria-hidden="true" />
                              <span>Thêm</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPendingExclusiveA('');
                                setPendingExclusiveB('');
                                setShowPairCreator(false);
                              }}
                              className="text-fg-muted hover:text-fg h-8 cursor-pointer rounded-md px-2 text-xs font-medium transition"
                            >
                              Hủy
                            </button>
                          </div>
                          <p className="text-fg-subtle text-xs">
                            Sinh viên không thể chọn đồng thời 2 đáp án trong cùng một cặp.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()}
            </div>
          )}

          {/* File Upload Settings (Google Forms clean inline layout) */}
          {field.type === 'file' && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-4">
                <span className="text-fg text-[13px] font-normal">
                  Chỉ cho phép các loại tệp cụ thể
                </span>
                <Switch
                  checked={Boolean(
                    field.validation?.allowedFileTypes &&
                    field.validation.allowedFileTypes.length > 0,
                  )}
                  onCheckedChange={(checked) =>
                    onUpdateField({
                      ...field,
                      validation: {
                        ...field.validation,
                        allowedFileTypes: checked ? ['pdf', 'image'] : undefined,
                      },
                    })
                  }
                  aria-label="Chỉ cho phép các loại tệp cụ thể"
                  className="h-5 w-9 [&>[data-slot=switch-thumb]]:size-4 [&>[data-slot=switch-thumb]]:data-[checked]:translate-x-4"
                />
              </div>

              {Boolean(
                field.validation?.allowedFileTypes && field.validation.allowedFileTypes.length > 0,
              ) && (
                <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 pl-1 sm:grid-cols-2">
                  {FILE_TYPE_OPTIONS.map((item) => {
                    const currentList = field.validation?.allowedFileTypes ?? [];
                    const isChecked = currentList.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className="text-fg flex cursor-pointer items-center gap-2.5 text-[13px] select-none"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const nextList = e.target.checked
                              ? [...currentList, item.id]
                              : currentList.filter((id) => id !== item.id);
                            onUpdateField({
                              ...field,
                              validation: {
                                ...field.validation,
                                allowedFileTypes: nextList,
                              },
                            });
                          }}
                          className="accent-accent size-4 rounded"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between gap-4 sm:max-w-sm">
                  <span className="text-fg text-[13px]">Số lượng tệp tối đa</span>
                  <select
                    value={field.validation?.maxFiles ?? 1}
                    onChange={(e) =>
                      onUpdateField({
                        ...field,
                        validation: {
                          ...field.validation,
                          maxFiles: Number(e.target.value),
                        },
                      })
                    }
                    className="border-line/80 bg-surface text-fg focus:border-accent h-9 min-w-[96px] cursor-pointer rounded-md border px-2.5 text-[13px] outline-none"
                  >
                    <option value={1}>1</option>
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-4 sm:max-w-sm">
                  <span className="text-fg text-[13px]">Kích thước tệp tối đa</span>
                  <select
                    value={field.validation?.maxFileSizeMb ?? 10}
                    onChange={(e) =>
                      onUpdateField({
                        ...field,
                        validation: {
                          ...field.validation,
                          maxFileSizeMb: Number(e.target.value),
                        },
                      })
                    }
                    className="border-line/80 bg-surface text-fg focus:border-accent h-9 min-w-[96px] cursor-pointer rounded-md border px-2.5 text-[13px] outline-none"
                  >
                    <option value={1}>1 MB</option>
                    <option value={10}>10 MB</option>
                    <option value={100}>100 MB</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Dotted Google Forms answer line preview for non-select, non-file types */}
          {field.type !== 'select' && field.type !== 'file' && (
            <div className="pt-1 pb-2">
              {field.type === 'number' && (
                <div className="border-line-strong/60 text-fg-subtle max-w-[260px] border-b border-dotted pb-1.5 text-[13px]">
                  Sinh viên sẽ nhập giá trị dạng số
                </div>
              )}
              {field.type === 'text' && (
                <div className="border-line-strong/60 text-fg-subtle max-w-xs border-b border-dotted pb-1.5 text-[13px]">
                  Văn bản câu trả lời ngắn
                </div>
              )}
              {field.type === 'textarea' && (
                <div className="border-line-strong/60 text-fg-subtle max-w-lg border-b border-dotted pb-1.5 text-[13px]">
                  Văn bản câu trả lời dài
                </div>
              )}
              {field.type === 'date' && (
                <div className="border-line-strong/60 text-fg-subtle flex max-w-[210px] items-center justify-between border-b border-dotted pb-1.5 text-[13px]">
                  <span>Ngày, tháng, năm</span>
                  <Calendar className="size-4 shrink-0 opacity-75" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          {/* Validation Limits Toggle / Panel */}
          {field.type === 'number' && (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setShowValidationSettings(!showValidationSettings)}
                className="text-fg-muted hover:text-accent flex cursor-pointer flex-wrap items-center gap-1.5 text-xs transition"
              >
                <HelpCircle className="size-3.5" aria-hidden="true" />
                <span>
                  {showValidationSettings ? 'Ẩn giới hạn giá trị' : 'Cấu hình giới hạn giá trị'}
                </span>
                {!showValidationSettings && validationSummaryParts.length > 0 && (
                  <span className="text-fg font-mono text-xs">
                    ({validationSummaryParts.join(', ')})
                  </span>
                )}
              </button>

              {showValidationSettings && (
                <div className="border-line/70 bg-surface-2/40 flex flex-wrap items-end gap-3 rounded-lg border p-3 text-xs sm:flex-nowrap">
                  <div className="min-w-0 flex-1">
                    <label className="text-fg-muted text-xs font-medium">Tối thiểu</label>
                    <input
                      type="number"
                      value={field.validation?.min ?? ''}
                      onChange={(e) =>
                        onUpdateField({
                          ...field,
                          validation: {
                            ...field.validation,
                            min: e.target.value ? Number(e.target.value) : undefined,
                          },
                        })
                      }
                      placeholder="0"
                      className="border-line/80 bg-surface text-fg focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded-md border px-2 text-xs outline-none focus:ring-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <label className="text-fg-muted text-xs font-medium">Tối đa</label>
                    <input
                      type="number"
                      value={field.validation?.max ?? ''}
                      onChange={(e) =>
                        onUpdateField({
                          ...field,
                          validation: {
                            ...field.validation,
                            max: e.target.value ? Number(e.target.value) : undefined,
                          },
                        })
                      }
                      placeholder="4"
                      className="border-line/80 bg-surface text-fg focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded-md border px-2 text-xs outline-none focus:ring-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <label className="text-fg-muted text-xs font-medium">Bước nhảy thử điểm</label>
                    <input
                      type="number"
                      min={field.validation?.integer ? 1 : undefined}
                      step={field.validation?.integer ? 1 : 'any'}
                      inputMode={field.validation?.integer ? 'numeric' : 'decimal'}
                      value={field.validation?.step ?? ''}
                      onKeyDown={(e) => {
                        if (
                          field.validation?.integer &&
                          ['.', ',', 'e', 'E', '-', '+'].includes(e.key)
                        ) {
                          e.preventDefault();
                        }
                      }}
                      onPaste={(e) => {
                        if (!field.validation?.integer) {
                          return;
                        }
                        const pasted = e.clipboardData.getData('text').trim();
                        if (!/^\d+$/.test(pasted)) {
                          e.preventDefault();
                        }
                      }}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!raw) {
                          onUpdateField({
                            ...field,
                            validation: { ...field.validation, step: undefined },
                          });
                          return;
                        }
                        if (field.validation?.integer) {
                          if (!/^\d+$/.test(raw)) {
                            return;
                          }
                          onUpdateField({
                            ...field,
                            validation: {
                              ...field.validation,
                              step: Number.parseInt(raw, 10),
                            },
                          });
                          return;
                        }
                        onUpdateField({
                          ...field,
                          validation: {
                            ...field.validation,
                            step: Number(raw),
                          },
                        });
                      }}
                      placeholder={field.validation?.integer ? '1' : '0.01'}
                      className="border-line/80 bg-surface text-fg focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded-md border px-2 text-xs outline-none focus:ring-1"
                    />
                  </div>
                  <div className="flex h-8 shrink-0 items-center px-1">
                    <label className="text-fg flex cursor-pointer items-center gap-1.5 text-xs select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(field.validation?.integer)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          const currentStep = field.validation?.step;
                          const shouldClearStep =
                            checked &&
                            currentStep !== undefined &&
                            currentStep !== null &&
                            !Number.isInteger(currentStep);
                          onUpdateField({
                            ...field,
                            validation: {
                              ...field.validation,
                              integer: checked,
                              ...(shouldClearStep ? { step: undefined } : {}),
                            },
                          });
                        }}
                        className="accent-accent size-3.5"
                      />
                      <span>Số nguyên</span>
                    </label>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={handleSaveValidation}
                      className="border-line/80 bg-surface text-fg hover:bg-surface-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition active:scale-98"
                    >
                      <Check className="text-accent size-3.5" aria-hidden="true" />
                      <span>Áp dụng</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scoring Rules Section - Always visible for scorable fields */}
          {(field.type === 'number' || field.type === 'select') && (
            <div className="border-line/60 border-t pt-3">
              <QuestionScoringPanel
                field={field}
                allFields={allFields}
                group={scoringGroup}
                onUpdateGroup={onUpdateScoringGroup}
                onRemoveGroup={onRemoveScoringGroup}
              />
            </div>
          )}

          {/* Bottom Action Controls (Google Forms Style) — hidden for file evidence
              because "Tệp minh chứng" is a pinned system field that is always required. */}
          {field.type !== 'file' && (
            <div className="border-line/60 mt-4 flex items-center justify-end gap-1.5 border-t pt-3">
              <button
                type="button"
                onClick={onDuplicate}
                title="Tạo bản sao quy tắc này"
                aria-label="Tạo bản sao quy tắc này"
                className="text-fg-muted hover:bg-surface-2 hover:text-fg flex size-9 cursor-pointer items-center justify-center rounded-full transition active:scale-95"
              >
                <Copy className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onDelete}
                title="Xóa quy tắc này"
                aria-label="Xóa quy tắc này"
                className="text-fg-muted hover:bg-danger-soft/60 hover:text-danger flex size-9 cursor-pointer items-center justify-center rounded-full transition active:scale-95"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>

              <div className="bg-line/70 mx-1.5 h-6 w-px" />

              <label
                onClick={(e) => e.stopPropagation()}
                className="flex cursor-pointer items-center gap-2.5 select-none"
              >
                <span className="text-fg-muted text-xs font-medium">Bắt buộc</span>
                <Switch
                  checked={Boolean(field.required)}
                  onCheckedChange={(checked) => onUpdateField({ ...field, required: checked })}
                  aria-label="Bắt buộc trả lời quy tắc này"
                  className="h-5 w-9 [&>[data-slot=switch-thumb]]:size-4 [&>[data-slot=switch-thumb]]:data-[checked]:translate-x-4"
                />
              </label>
            </div>
          )}
        </div>
      ) : (
        <QuestionCardPreview block={block} control={control} field={field} />
      )}

      {/* Confirmation Modal for destructive type change */}
      <ConfirmationModal
        isOpen={Boolean(pendingTypeChange)}
        onClose={() => setPendingTypeChange(null)}
        onConfirm={handleConfirmTypeChange}
        variant="warning"
        title="Thay đổi kiểu dữ liệu quy tắc"
        description={`Kiểu '${pendingTypeChange?.type}' không hỗ trợ tính điểm. Nếu tiếp tục, cấu hình chấm điểm hiện tại của quy tắc này sẽ bị xóa. Bạn có chắc chắn muốn đổi không?`}
        confirmText="Xác nhận đổi"
        cancelText="Hủy bỏ"
      />
    </GoogleFormCard>
  );
}
