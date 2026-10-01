'use client';

import { Check, CloudUpload, Copy, GripVertical, HelpCircle, Plus, Trash2, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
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
    <div
      ref={cardRef}
      role="region"
      aria-label={`Quy tắc: ${field.label || 'Chưa đặt tên'}`}
      onClick={onSelect}
      onDragStart={onDragStart}
      onDragEnd={(e) => {
        setIsHandleHovered(false);
        onDragEnd?.(e);
      }}
      onDragOver={onDragOver}
      onDrop={onDrop}
      draggable={canDrag}
      className={`group relative rounded-xl border bg-white p-5 transition-all duration-200 sm:p-6 ${
        isDragging ? 'border-dashed border-slate-400 opacity-40' : ''
      } ${
        isActive
          ? 'border-accent ring-accent/15 shadow-md ring-2'
          : 'border-line hover:border-slate-300 hover:shadow-2xs'
      }`}
    >
      {/* Drag handle at top (hidden for file upload questions) */}
      {field.type !== 'file' && (
        <div className="mb-2 flex items-center justify-center">
          <div
            title="Kéo để thay đổi thứ tự"
            onMouseEnter={() => setIsHandleHovered(true)}
            onMouseLeave={() => setIsHandleHovered(false)}
            onMouseDown={() => setIsHandleHovered(true)}
            className="group-hover:text-accent flex cursor-grab items-center justify-center rounded px-4 py-1 text-slate-400 transition hover:bg-slate-100 active:cursor-grabbing"
          >
            <GripVertical className="size-4 rotate-90" />
          </div>
        </div>
      )}

      {isActive ? (
        /* Active Editor Mode */
        <div className="space-y-4">
          {/* Row 1: Rule Title & Type Picker (Google Forms style) */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex-1">
              <input
                ref={titleInputRef}
                type="text"
                value={field.label}
                onChange={(e) => onUpdateField({ ...field, label: e.target.value })}
                placeholder="Tên quy tắc"
                className="focus:border-accent w-full rounded-t-sm border-b-2 border-slate-300 bg-slate-100/70 px-3.5 py-2.5 text-base font-semibold text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 focus:bg-slate-100 focus:outline-none"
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
            <input
              type="text"
              value={block.description ?? ''}
              onChange={(e) => onUpdateBlock({ ...block, description: e.target.value })}
              placeholder="Thêm gợi ý hoặc hướng dẫn cho quy tắc này..."
              className="hover:border-line focus:border-accent w-full border-b border-transparent bg-transparent py-1 text-xs text-slate-600 transition outline-none placeholder:text-slate-400 focus:text-slate-900"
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
                    <div className="flex flex-wrap items-center gap-3 pt-3 text-xs text-slate-700">
                      <span className="font-medium text-slate-800">Số câu được chọn tối đa:</span>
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
                        className={`focus:border-accent w-20 rounded-md border bg-white px-2.5 py-1 text-xs text-slate-900 transition outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
                          isOverLimit
                            ? 'border-rose-400 hover:border-rose-500 focus:border-rose-500'
                            : 'border-slate-300 hover:border-slate-400'
                        }`}
                      />
                      <label className="flex cursor-pointer items-center gap-1.5 select-none">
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
                        <span className="text-[11px] font-medium text-rose-600">
                          * Số câu được chọn ({maxSelect}) vượt quá số đáp án hiện có ({optionCount}
                          ). Vui lòng giảm số câu hoặc thêm đáp án trước khi lưu.
                        </span>
                      ) : (
                        typeof maxSelect === 'number' &&
                        maxSelect > 1 && (
                          <span className="text-[11px] text-amber-600">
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
                    <div className="space-y-2 pt-3 text-xs text-slate-700">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-800">
                          Đáp án loại trừ lẫn nhau:
                        </span>
                        {!showPairCreator && (
                          <button
                            type="button"
                            onClick={() => setShowPairCreator(true)}
                            className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                          >
                            <Plus className="size-3" />
                            <span>Thêm cặp</span>
                          </button>
                        )}
                      </div>
                      {pairs.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {pairs.map(([a, b]) => (
                            <span
                              key={`${a}|||${b}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pr-1.5 pl-2.5 text-[11px] font-medium text-slate-700"
                            >
                              <span className="max-w-40 truncate" title={a}>
                                {a}
                              </span>
                              <X className="size-3 shrink-0 text-slate-400" />
                              <span className="max-w-40 truncate" title={b}>
                                {b}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveExclusivePair(a, b)}
                                title={`Xóa cặp loại trừ ${a} × ${b}`}
                                className="grid size-5 place-items-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                              >
                                <X className="size-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                      {showPairCreator && (
                        <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={pendingExclusiveA}
                              onChange={(e) => setPendingExclusiveA(e.target.value)}
                              className="focus:border-accent max-w-44 truncate rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 outline-none"
                            >
                              <option value="">Chọn đáp án…</option>
                              {options.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <span className="font-bold text-slate-400">×</span>
                            <select
                              value={pendingExclusiveB}
                              onChange={(e) => setPendingExclusiveB(e.target.value)}
                              className="focus:border-accent max-w-44 truncate rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 outline-none"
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
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus className="size-3.5" />
                              <span>Thêm</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPendingExclusiveA('');
                                setPendingExclusiveB('');
                                setShowPairCreator(false);
                              }}
                              className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
                            >
                              Hủy
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Sinh viên không thể chọn đồng thời 2 đáp án trong cùng một cặp.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()}
            </div>
          )}

          {/* File Upload Settings (for file types) */}
          {field.type === 'file' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              {/* Switch: Chỉ cho phép các loại tệp cụ thể */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-800">
                  Chỉ cho phép các loại tệp cụ thể
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(
                    field.validation?.allowedFileTypes &&
                    field.validation.allowedFileTypes.length > 0,
                  )}
                  onClick={() => {
                    const hasTypes = Boolean(
                      field.validation?.allowedFileTypes &&
                      field.validation.allowedFileTypes.length > 0,
                    );
                    onUpdateField({
                      ...field,
                      validation: {
                        ...field.validation,
                        allowedFileTypes: hasTypes ? undefined : ['pdf', 'image'],
                      },
                    });
                  }}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                    field.validation?.allowedFileTypes &&
                    field.validation.allowedFileTypes.length > 0
                      ? 'bg-accent'
                      : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      field.validation?.allowedFileTypes &&
                      field.validation.allowedFileTypes.length > 0
                        ? 'translate-x-4.5'
                        : 'translate-x-0.5'
                    } mt-0.5`}
                  />
                </button>
              </div>

              {/* Grid of file types when switch is on */}
              {Boolean(
                field.validation?.allowedFileTypes && field.validation.allowedFileTypes.length > 0,
              ) && (
                <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                  {FILE_TYPE_OPTIONS.map((item) => {
                    const currentList = field.validation?.allowedFileTypes ?? [];
                    const isChecked = currentList.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 select-none"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            let nextList: string[];
                            if (e.target.checked) {
                              nextList = [...currentList, item.id];
                            } else {
                              nextList = currentList.filter((id) => id !== item.id);
                            }
                            onUpdateField({
                              ...field,
                              validation: {
                                ...field.validation,
                                allowedFileTypes: nextList,
                              },
                            });
                          }}
                          className="accent-accent size-3.5 rounded"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Selects: Số lượng tệp tối đa & Kích thước tệp tối đa */}
              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:gap-6">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <span className="whitespace-nowrap">Số lượng tệp tối đa</span>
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
                    className="border-line focus:border-accent rounded-md border bg-white px-2.5 py-1 text-xs text-slate-900 outline-none"
                  >
                    <option value={1}>1</option>
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <span className="whitespace-nowrap">Kích thước tệp tối đa</span>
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
                    className="border-line focus:border-accent rounded-md border bg-white px-2.5 py-1 text-xs text-slate-900 outline-none"
                  >
                    <option value={1}>1 MB</option>
                    <option value={10}>10 MB</option>
                    <option value={100}>100 MB</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Simple input preview for non-select, non-file types */}
          {field.type !== 'select' && field.type !== 'file' && (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-3 text-xs text-slate-500">
              {field.type === 'number' && 'Sinh viên sẽ nhập giá trị dạng số.'}
              {field.type === 'text' && 'Sinh viên sẽ nhập câu trả lời văn bản ngắn.'}
              {field.type === 'textarea' && 'Sinh viên sẽ nhập đoạn văn bản dài.'}
              {field.type === 'date' && 'Sinh viên sẽ chọn ngày từ lịch (dd/mm/yyyy).'}
            </div>
          )}

          {/* Validation Limits Toggle / Panel */}
          {field.type === 'number' && (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setShowValidationSettings(!showValidationSettings)}
                className="hover:text-accent flex flex-wrap items-center gap-1.5 text-xs text-slate-500 transition"
              >
                <HelpCircle className="size-3.5" />
                <span>
                  {showValidationSettings ? 'Ẩn giới hạn giá trị' : 'Cấu hình giới hạn giá trị'}
                </span>
                {!showValidationSettings && validationSummaryParts.length > 0 && (
                  <span className="font-mono text-[11px] text-slate-600">
                    ({validationSummaryParts.join(', ')})
                  </span>
                )}
              </button>

              {showValidationSettings && (
                <div className="border-line flex flex-wrap items-end gap-3 rounded-lg border bg-slate-50/50 p-3 text-xs sm:flex-nowrap">
                  <div className="min-w-0 flex-1">
                    <label className="text-[10px] text-slate-500 uppercase">Tối thiểu</label>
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
                      className="border-line focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded border bg-white px-2 text-xs text-slate-900 outline-none focus:ring-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <label className="text-[10px] text-slate-500 uppercase">Tối đa</label>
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
                      className="border-line focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded border bg-white px-2 text-xs text-slate-900 outline-none focus:ring-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <label className="text-[10px] text-slate-500 uppercase">Bước nhảy</label>
                    <input
                      type="number"
                      step="any"
                      value={field.validation?.step ?? ''}
                      onChange={(e) =>
                        onUpdateField({
                          ...field,
                          validation: {
                            ...field.validation,
                            step: e.target.value ? Number(e.target.value) : undefined,
                          },
                        })
                      }
                      placeholder="0.01"
                      className="border-line focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded border bg-white px-2 text-xs text-slate-900 outline-none focus:ring-1"
                    />
                  </div>
                  <div className="flex h-8 shrink-0 items-center px-1">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-800 select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(field.validation?.integer)}
                        onChange={(e) =>
                          onUpdateField({
                            ...field,
                            validation: {
                              ...field.validation,
                              integer: e.target.checked,
                            },
                          })
                        }
                        className="accent-accent size-3.5"
                      />
                      <span>Số nguyên</span>
                    </label>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={handleSaveValidation}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 active:scale-98"
                    >
                      <Check className="size-3.5 text-slate-500" />
                      <span>Áp dụng</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scoring Rules Section - Always visible for scorable fields */}
          {(field.type === 'number' || field.type === 'select') && (
            <div className="border-line border-t pt-3">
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
            <div className="border-line flex items-center justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={onDuplicate}
                title="Tạo bản sao quy tắc này"
                className="flex size-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95"
              >
                <Copy className="size-4" />
              </button>
              <button
                type="button"
                onClick={onDelete}
                title="Xóa quy tắc này"
                className="flex size-9 items-center justify-center rounded-full text-slate-500 transition hover:bg-red-50 hover:text-red-600 active:scale-95"
              >
                <Trash2 className="size-4" />
              </button>

              <div className="mx-1 h-5 w-px bg-slate-200" />

              <label className="flex cursor-pointer items-center gap-2.5 select-none">
                <span className="text-xs font-medium text-slate-700">Bắt buộc</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(field.required)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateField({ ...field, required: !field.required });
                  }}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                    field.required ? 'bg-accent' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block size-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      field.required ? 'translate-x-4.5' : 'translate-x-0.5'
                    } mt-0.5`}
                  />
                </button>
              </label>
            </div>
          )}
        </div>
      ) : (
        /* Inactive Compact Preview Mode */
        <div className="cursor-pointer space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                {field.label || 'Quy tắc chưa đặt tên'}
                {field.required && <span className="ml-1 text-red-600">*</span>}
              </h4>
              {block.description && (
                <p className="mt-0.5 text-xs whitespace-pre-line text-slate-500">
                  {block.description}
                </p>
              )}
            </div>
          </div>

          {/* Minimal Mock Preview */}
          <div className="pt-1">
            {field.type === 'select' && control === 'radio' && (
              <div className="space-y-1.5">
                {field.validation?.maxSelect && field.validation.maxSelect > 1 && (
                  <span className="inline-block rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                    Tối đa {field.validation.maxSelect} lựa chọn
                  </span>
                )}
                {(field.options?.slice(0, 3) ?? ['Lựa chọn 1', 'Lựa chọn 2']).map((opt, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-600">
                    <div
                      className={
                        field.validation?.maxSelect &&
                        (field.validation.maxSelect > 1 || field.validation.maxSelect === 0)
                          ? 'size-3 rounded-xs border border-slate-300'
                          : 'size-3 rounded-full border border-slate-300'
                      }
                    />
                    <span>{opt}</span>
                  </div>
                ))}
                {field.validation?.allowOther && (
                  <div className="flex items-center gap-2 text-xs text-slate-500 italic">
                    <div
                      className={
                        field.validation?.maxSelect &&
                        (field.validation.maxSelect > 1 || field.validation.maxSelect === 0)
                          ? 'size-3 rounded-xs border border-slate-300'
                          : 'size-3 rounded-full border border-slate-300'
                      }
                    />
                    <span>Mục khác...</span>
                  </div>
                )}
                {(field.options?.length ?? 0) > 3 && (
                  <p className="text-[10px] text-slate-500">
                    + {field.options ? field.options.length - 3 : 0} lựa chọn khác
                  </p>
                )}
              </div>
            )}
            {field.type === 'select' && control === 'scale' && (
              <div className="flex flex-wrap gap-1.5">
                {(field.options ?? ['1', '2', '3', '4', '5']).map((opt, i) => (
                  <div
                    key={i}
                    className="border-line flex size-7 items-center justify-center rounded border bg-slate-50 text-[11px] font-medium text-slate-700"
                  >
                    {opt}
                  </div>
                ))}
              </div>
            )}
            {field.type === 'select' && control === 'dropdown' && (
              <div className="border-line flex h-8 max-w-xs items-center justify-between rounded border bg-slate-50 px-2.5 text-xs text-slate-600">
                <span>Chọn một mục...</span>
                <span className="text-[10px]">▼</span>
              </div>
            )}
            {field.type === 'number' && (
              <div className="border-line flex h-8 max-w-xs items-center rounded border bg-slate-50 px-2.5 text-xs text-slate-600">
                Nhập số...
              </div>
            )}
            {field.type === 'text' && <div className="bg-line h-0.5 w-48" />}
            {field.type === 'textarea' && (
              <div className="border-line h-10 w-full max-w-sm rounded border bg-slate-50 p-2 text-xs text-slate-600">
                Văn bản đoạn văn...
              </div>
            )}
            {field.type === 'file' && (
              <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-3 text-xs text-slate-500">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500">
                    <CloudUpload className="size-3.5" />
                  </div>
                  <span className="text-slate-600">
                    Sinh viên tải tệp lên (tối đa {field.validation?.maxFiles ?? 1} tệp)
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Tối đa {field.validation?.maxFileSizeMb ?? 10} MB
                </span>
              </div>
            )}
            {field.type === 'date' && (
              <div className="border-line flex h-8 max-w-xs items-center rounded border bg-slate-50 px-2.5 text-xs text-slate-600">
                dd/mm/yyyy
              </div>
            )}
          </div>
        </div>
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
    </div>
  );
}
