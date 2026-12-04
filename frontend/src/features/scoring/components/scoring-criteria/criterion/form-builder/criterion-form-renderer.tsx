'use client';

import { Eye, FileText, Paperclip, X } from 'lucide-react';
import React, { useId, useMemo, useRef, useState } from 'react';
import type { FieldErrors, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form';

import { DateInput } from '@/components/ui/date-input';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { isFailedCreditsField } from '@/features/achievements/utils/criterion-floor';
import { validateEvidenceFile } from '@/features/achievements/utils/evidence-file-rules';
import type {
  CriterionFormLayout,
  CriterionQuestionBlock,
  CriterionScoringConfig,
  CriterionSectionBlock,
  CriterionTextBlock,
} from '@/features/scoring/types/scoring.types';
import { isOtherOptionValue, OTHER_OPTION_VALUE } from '@/features/scoring/utils/criterion-scoring';
import {
  getExclusiveConflict,
  getHiddenExclusiveOptions,
  normalizeExclusivePairs,
} from '@/features/scoring/utils/exclusive-options';
import { notification } from '@/lib/notification';

import { normalizeFormLayout } from './form-layout.adapter';
import { InlineThreadBox } from './inline-thread-box';

export interface CriterionFormRendererProps {
  /**
   * FieldKey đang mở khung soạn bình luận (highlight riêng).
   */
  activeFieldKey?: string;
  /**
   * Số bình luận nháp theo fieldKey, dùng để highlight + badge kiểu Google Docs.
   */
  annotatedFieldKeys?: Record<string, number>;
  /** FieldKey đang mở khung soạn bình luận inline ngay dưới trường. */
  composerFieldKey?: string | null;
  /** Nội dung khung soạn inline. */
  composerText?: string;
  onComposerCancel?: () => void;
  onComposerSave?: () => void;
  onComposerTextChange?: (value: string) => void;
  /** Xóa bình luận inline của 1 trường (index trong danh sách của trường đó). */
  onDeleteThread?: (fieldKey: string, indexInField: number) => void;
  /** Bình luận inline theo fieldKey (hiển thị ngay dưới trường). */
  threadsByField?: Record<string, string[]>;
  /**
   * Bật chế độ ghim bình luận: mỗi câu hỏi hiện nút bình luận.
   */
  annotationMode?: boolean;
  fields: AchievementAttributeField[];
  /**
   * Ẩn các câu hỏi tải tệp khi xem readonly (minh chứng đã có khu vực xem riêng).
   */
  hideFileQuestions?: boolean;
  layout?: CriterionFormLayout | null;
  mode?: 'submission' | 'preview' | 'readonly';
  onAnnotateField?: (field: { key: string; label: string }) => void;
  values?: Record<string, any>;
  onChange?: (key: string, value: any) => void;
  register?: UseFormRegister<any>;
  setValue?: UseFormSetValue<any>;
  watch?: UseFormWatch<any>;
  errors?: FieldErrors<any>;
  // Header / Metadata props
  showHeader?: boolean;
  criterionName?: string;
  criterionDescription?: string;
  isMandatory?: boolean;
  maxScore?: number;
  weight?: number;
  allowMultipleEvidence?: boolean;
  showEvidenceUpload?: boolean;
  evidenceFiles?: File[];
  onEvidenceFilesChange?: (files: File[]) => void;
  /**
   * Lỗi máy chủ theo tên tệp (ví dụ tệp vượt qua kiểm tra client nhưng bị
   * backend từ chối 415). Dòng tệp khớp tên sẽ viền đỏ kèm thông báo.
   */
  serverFileErrors?: Record<string, string>;
  retainedFileNames?: Record<string, string>;
  // Live scoring & simulation preview props
  fieldScores?: Record<string, number | undefined>;
  scoringConfig?: CriterionScoringConfig | null;
}

const inputBaseClass =
  'w-full rounded-md border border-line bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-accent focus:ring-1 focus:ring-accent/15 disabled:bg-slate-100';

function getFieldHelperText(field: AchievementAttributeField): string {
  const v = field.validation;
  const isFailedCredits = isFailedCreditsField(field);

  if (isFailedCredits && field.type === 'number') {
    const max = v?.max !== undefined && v.max !== null ? v.max : 0;
    const parts = [`tối đa ${max}`];
    if (v?.integer) {
      parts.push('số nguyên');
    }
    return `Giới hạn: ${parts.join(', ')}`;
  }

  if (!v) {
    return '';
  }

  if (field.type === 'number') {
    const parts: string[] = [];

    if (v.min !== undefined && v.min !== null && v.max !== undefined && v.max !== null) {
      if (v.min === v.max) {
        parts.push(`chính xác ${v.min}`);
      } else {
        parts.push(`từ ${v.min} đến ${v.max}`);
      }
    } else if (v.max !== undefined && v.max !== null) {
      parts.push(`tối đa ${v.max}`);
    } else if (v.min !== undefined && v.min !== null) {
      parts.push(`tối thiểu ${v.min}`);
    }
    if (v.integer) {
      parts.push('số nguyên');
    }
    return parts.length > 0 ? `Giới hạn: ${parts.join(', ')}` : '';
  }

  if (field.type === 'text' || field.type === 'textarea') {
    const parts: string[] = [];
    if (
      v.minLength !== undefined &&
      v.minLength !== null &&
      v.maxLength !== undefined &&
      v.maxLength !== null
    ) {
      parts.push(`từ ${v.minLength} đến ${v.maxLength} ký tự`);
    } else if (v.minLength !== undefined && v.minLength !== null) {
      parts.push(`tối thiểu ${v.minLength} ký tự`);
    } else if (v.maxLength !== undefined && v.maxLength !== null) {
      parts.push(`tối đa ${v.maxLength} ký tự`);
    }
    return parts.length > 0 ? `Độ dài: ${parts.join(', ')}` : '';
  }

  return '';
}

function QuestionFileInput({
  disabled,
  field,
  onChange,
  retainedFileNames,
  serverFileErrors,
  value,
}: {
  field: AchievementAttributeField;
  value: any;
  disabled?: boolean;
  onChange: (files: Array<File | string>) => void;
  retainedFileNames?: Record<string, string>;
  serverFileErrors?: Record<string, string>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const files: Array<File | string> = useMemo(() => {
    if (!value) {
      return [];
    }
    if (Array.isArray(value)) {
      return value;
    }
    return [value];
  }, [value]);

  const maxFiles = field.validation?.maxFiles ?? 1;
  const maxMb = field.validation?.maxFileSizeMb ?? 10;
  const allowed = field.validation?.allowedFileTypes;

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (!selected.length) {
      return;
    }

    let nextFiles: Array<File | string>;
    if (maxFiles > 1) {
      nextFiles = [...files, ...selected].slice(0, maxFiles);
    } else {
      nextFiles = [selected[0]];
    }
    onChange(nextFiles);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemove = (index: number) => {
    const nextFiles = files.filter((_, i) => i !== index);
    onChange(nextFiles);
  };

  const acceptAttr = useMemo(() => {
    if (!allowed || allowed.length === 0) {
      return undefined;
    }
    const map: Record<string, string> = {
      pdf: '.pdf,application/pdf',
      image: '.png,.jpg,.jpeg,image/png,image/jpeg',
      document:
        '.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      spreadsheet:
        '.xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      presentation: '.ppt,.pptx',
      video: 'video/*',
      audio: 'audio/*',
      drawing: 'image/*',
    };
    return allowed.map((k) => map[k] || `.${k}`).join(',');
  }, [allowed]);

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        multiple={maxFiles > 1}
        accept={acceptAttr}
        disabled={disabled}
        onChange={handleSelect}
        className="hidden"
      />

      <div className="flex flex-wrap items-center gap-3">
        {files.length < maxFiles && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="border-line inline-flex items-center gap-2 rounded-lg border bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 active:scale-98 disabled:opacity-50"
          >
            <Paperclip className="size-3.5 text-slate-500" />
            <span>Thêm tệp</span>
          </button>
        )}

        <span className="text-[11px] text-slate-500">
          Tối đa {maxFiles} tệp (tối đa {maxMb} MB)
          {allowed && allowed.length > 0 && ` · Định dạng: ${allowed.join(', ')}`}
        </span>
      </div>

      {files.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {files.map((file, idx) => {
            const fileName =
              typeof file === 'string' ? (retainedFileNames?.[file] ?? file) : file.name;
            const fileSize =
              typeof file === 'object' && file && 'size' in file ? (file as File).size : undefined;
            // Tệp đã tải lên trước đó (chuỗi định danh) luôn coi là hợp lệ.
            // Tệp mới chọn kiểm tra ngay theo đúng cấu hình của câu hỏi.
            const clientIssue =
              typeof file === 'string'
                ? null
                : validateEvidenceFile(file, {
                    allowedFileTypes: allowed,
                    maxSizeMb: maxMb,
                  });
            const issue = clientIssue ?? serverFileErrors?.[fileName] ?? null;
            return (
              <div key={`${fileName}-${idx}`}>
                <div
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2 text-xs ${
                    issue ? 'border-rose-300 bg-rose-50/70' : 'border-line bg-slate-50/70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText
                      className={`size-4 shrink-0 ${issue ? 'text-rose-400' : 'text-slate-400'}`}
                    />
                    <span
                      className={`truncate font-medium ${issue ? 'text-rose-800' : 'text-slate-800'}`}
                    >
                      {fileName}
                    </span>
                    {fileSize !== undefined && (
                      <span
                        className={`shrink-0 text-[11px] ${issue ? 'text-rose-500' : 'text-slate-500'}`}
                      >
                        ({(fileSize / (1024 * 1024)).toFixed(2)} MB)
                      </span>
                    )}
                  </div>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => handleRemove(idx)}
                      title="Xóa tệp"
                      className="rounded p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                {issue && (
                  <p className="mt-1 pl-1 text-[11px] font-medium text-rose-600">{issue}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CriterionFormRenderer({
  activeFieldKey,
  annotatedFieldKeys,
  annotationMode,
  allowMultipleEvidence,
  composerFieldKey,
  composerText,
  criterionDescription,
  criterionName,
  errors,
  evidenceFiles: externalEvidenceFiles,
  fields,
  hideFileQuestions,
  isMandatory,
  layout,
  maxScore: _maxScore,
  mode = 'preview',
  onAnnotateField,
  onChange,
  onComposerCancel,
  onComposerSave,
  onComposerTextChange,
  onDeleteThread,
  onEvidenceFilesChange,
  register: _register,
  retainedFileNames,
  scoringConfig,
  serverFileErrors,
  setValue,
  showEvidenceUpload,
  showHeader = false,
  threadsByField,
  values: externalValues,
  watch,
  weight,
}: CriterionFormRendererProps) {
  const componentInstanceId = useId();
  const [internalValues, setInternalValues] = useState<Record<string, any>>({});
  const [internalEvidenceFiles, setInternalEvidenceFiles] = useState<File[]>([]);
  const evidenceFiles = externalEvidenceFiles ?? internalEvidenceFiles;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resolvedLayout = normalizeFormLayout(layout, fields);
  const fieldsMap = new Map(fields.map((f) => [f.key, f]));

  const optionScoresMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!scoringConfig?.groups) {
      return map;
    }
    for (const group of scoringConfig.groups) {
      if (group.method === 'TIERS' && group.tiers) {
        for (const tier of group.tiers) {
          if (tier.optionValue !== undefined && tier.optionValue !== null) {
            map.set(`${group.fieldKey}:::${tier.optionValue}`, tier.score);
          }
        }
      }
    }
    return map;
  }, [scoringConfig]);

  const getOptionScore = (fieldKey: string, optionValue: string): number | undefined => {
    const exact = optionScoresMap.get(`${fieldKey}:::${optionValue}`);
    if (exact !== undefined) {
      return exact;
    }
    // Tier "Khác" có thể lưu dưới dạng viết hoa/thường khác nhau ở dữ liệu cũ.
    for (const [key, score] of optionScoresMap) {
      const separator = `${fieldKey}:::`;
      if (key.startsWith(separator) && isOtherOptionValue(key.slice(separator.length))) {
        return score;
      }
    }
    return undefined;
  };

  const hasFileQuestionBlocks = fields.some((f) => f.type === 'file');
  const shouldShowEvidence =
    !hasFileQuestionBlocks && (showEvidenceUpload ?? allowMultipleEvidence !== undefined);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (!selected.length) {
      return;
    }

    let nextFiles: File[];
    if (allowMultipleEvidence) {
      nextFiles = [...evidenceFiles, ...selected];
    } else {
      nextFiles = [selected[0]];
    }

    if (onEvidenceFilesChange) {
      onEvidenceFilesChange(nextFiles);
    } else {
      setInternalEvidenceFiles(nextFiles);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (index: number) => {
    const nextFiles = evidenceFiles.filter((_, i) => i !== index);
    if (onEvidenceFilesChange) {
      onEvidenceFilesChange(nextFiles);
    } else {
      setInternalEvidenceFiles(nextFiles);
    }
  };

  const handleClearAllFiles = () => {
    if (onEvidenceFilesChange) {
      onEvidenceFilesChange([]);
    } else {
      setInternalEvidenceFiles([]);
    }
  };

  const getValue = (key: string): any => {
    if (mode === 'submission' && watch) {
      return watch(`attributes.${key}`);
    }
    if (externalValues && key in externalValues) {
      return externalValues[key];
    }
    return internalValues[key] ?? '';
  };

  const handleFieldChange = (key: string, val: any) => {
    if (mode === 'submission' && setValue) {
      setValue(`attributes.${key}`, val, {
        shouldValidate: true,
        shouldDirty: true,
      });
      return;
    }
    if (onChange) {
      onChange(key, val);
    } else {
      setInternalValues((prev) => ({ ...prev, [key]: val }));
    }
  };

  const getFieldError = (key: string): string | undefined => {
    if (!errors?.attributes) {
      return undefined;
    }
    const attrErrors = errors.attributes as Record<string, { message?: string } | undefined>;
    return attrErrors[key]?.message;
  };

  return (
    <div className="w-full space-y-4 font-sans text-slate-900">
      {/* Optional Header Banner */}
      {showHeader && (criterionName || criterionDescription) && (
        <div className="border-line rounded-xl border bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-accent text-lg font-bold tracking-tight sm:text-xl">
              {criterionName || 'Tiêu chí đánh giá'}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {isMandatory ? (
                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-rose-700">
                  Tiêu chí bắt buộc khai báo
                </span>
              ) : (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-slate-600">
                  Tiêu chí không bắt buộc
                </span>
              )}
              {weight !== undefined && weight > 0 && (
                <SimpleTooltip
                  content={
                    <span>
                      Hệ số nhân <strong>x{weight}</strong>: Điểm đạt được của tiêu chí này sẽ được
                      nhân với hệ số {weight} khi tổng hợp điểm xét duyệt.
                    </span>
                  }
                >
                  <span className="cursor-help rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-200/80">
                    Trọng số: {weight}
                  </span>
                </SimpleTooltip>
              )}
            </div>
          </div>
          {criterionDescription && (
            <p className="mt-2 text-xs leading-relaxed whitespace-pre-line text-slate-600">
              {criterionDescription}
            </p>
          )}
        </div>
      )}

      {/* Render Blocks */}
      {resolvedLayout.blocks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-12 text-center text-xs text-slate-500">
          Chưa có trường thông tin nào trong biểu mẫu.
        </div>
      ) : (
        resolvedLayout.blocks.map((block) => {
          if (block.type === 'SECTION') {
            const section = block as CriterionSectionBlock;
            return (
              <div
                key={section.id}
                className="border-line rounded-xl border bg-slate-50/70 p-5 sm:p-6"
              >
                <h3 className="text-accent text-base font-bold tracking-tight">
                  {section.title || 'Phần không có tiêu đề'}
                </h3>
                {section.description && (
                  <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-slate-600">
                    {section.description}
                  </p>
                )}
              </div>
            );
          }

          if (block.type === 'TEXT') {
            const textBlock = block as CriterionTextBlock;
            return (
              <div
                key={textBlock.id}
                className="border-line rounded-xl border bg-white p-5 shadow-2xs sm:p-6"
              >
                {textBlock.title && (
                  <h4 className="text-sm font-semibold text-slate-900">{textBlock.title}</h4>
                )}
                {textBlock.description && (
                  <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-slate-600">
                    {textBlock.description}
                  </p>
                )}
              </div>
            );
          }

          // QUESTION block
          const qBlock = block as CriterionQuestionBlock;
          const field = fieldsMap.get(qBlock.fieldKey);
          if (!field) {
            return null;
          }

          const currentValue = getValue(field.key);
          const error = getFieldError(field.key);
          const helperText = mode === 'preview' ? getFieldHelperText(field) : '';
          const isRequired = field.required;
          const control = qBlock.control ?? (field.type === 'select' ? 'radio' : 'default');
          const annotateCount = annotatedFieldKeys?.[field.key] ?? 0;
          const fieldThreads = threadsByField?.[field.key] ?? [];
          const isComposerOpen = composerFieldKey === field.key;
          // Trỏ bút tới field nào thì field đó viền xanh (chưa có bình luận).
          const isHoverTarget =
            annotationMode && !error && activeFieldKey !== field.key && annotateCount === 0;

          if (field.type === 'file' && hideFileQuestions) {
            return null;
          }

          return (
            <div
              key={qBlock.id}
              onClick={
                annotationMode
                  ? () => onAnnotateField?.({ key: field.key, label: field.label })
                  : undefined
              }
              className={`rounded-xl border bg-white p-5 shadow-2xs transition-colors sm:p-6 ${
                error
                  ? 'border-rose-400 ring-1 ring-rose-400/20'
                  : activeFieldKey === field.key
                    ? 'border-amber-400 ring-2 ring-amber-300'
                    : annotateCount > 0
                      ? 'border-amber-300 ring-1 ring-amber-200'
                      : 'border-line'
              }${isHoverTarget ? 'hover:border-blue-400 hover:ring-1 hover:ring-blue-200' : ''}`}
            >
              {/* Question Label */}
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <label className="block text-sm font-semibold text-slate-900">
                    {field.label}
                    {isRequired && (
                      <span className="ml-1 text-rose-500" title="Trường bắt buộc nhập">
                        *
                      </span>
                    )}
                  </label>
                  {qBlock.description && (
                    <p className="mt-0.5 text-xs whitespace-pre-line text-slate-500">
                      {qBlock.description}
                    </p>
                  )}
                </div>
                {/* Ngoài chế độ bình luận: field đang giữ bình luận hiện nút xem lại */}
                {!annotationMode && annotateCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onAnnotateField?.({ key: field.key, label: field.label })}
                    title={`Xem ${annotateCount} bình luận về trường "${field.label}"`}
                    aria-label={`Xem ${annotateCount} bình luận về trường ${field.label}`}
                    className="relative grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 transition-colors hover:bg-amber-100"
                  >
                    <Eye className="size-4" />
                    <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                      {annotateCount}
                    </span>
                  </button>
                )}
              </div>

              {/* Question Input */}
              <div className="mt-2">
                {field.type === 'select' && control === 'radio' ? (
                  (() => {
                    const isMultiSelect = Boolean(
                      field.validation?.maxSelect &&
                      (field.validation.maxSelect > 1 || field.validation.maxSelect === 0),
                    );
                    const maxSelect = field.validation?.maxSelect;
                    const allowOther = Boolean(field.validation?.allowOther);
                    const exclusivePairs = normalizeExclusivePairs(
                      field.validation?.exclusivePairs,
                      field.options ?? [],
                    );

                    const selectedList: string[] = Array.isArray(currentValue)
                      ? currentValue
                      : currentValue
                        ? [String(currentValue)]
                        : [];

                    const otherItem = selectedList.find(
                      (v) =>
                        String(v).startsWith('Khác') ||
                        String(v).startsWith('Mục khác') ||
                        (!field.options?.includes(String(v)) && String(v).trim().length > 0),
                    );

                    const isOtherSelected = isMultiSelect
                      ? Boolean(otherItem)
                      : Boolean(
                          currentValue &&
                          (String(currentValue).startsWith('Khác') ||
                            String(currentValue).startsWith('Mục khác') ||
                            (!field.options?.includes(String(currentValue)) &&
                              String(currentValue).trim().length > 0)),
                        );

                    const otherText = isOtherSelected
                      ? (() => {
                          const raw = isMultiSelect
                            ? (otherItem ?? '')
                            : String(currentValue ?? '');
                          if (raw.startsWith('Khác: ')) {
                            return raw.slice(6);
                          }
                          if (raw === 'Khác' || raw === 'Mục khác') {
                            return '';
                          }
                          if (!field.options?.includes(raw)) {
                            return raw;
                          }
                          return '';
                        })()
                      : '';

                    const hiddenExclusiveOptions =
                      isMultiSelect && exclusivePairs.length > 0
                        ? getHiddenExclusiveOptions(
                            field.options ?? [],
                            selectedList,
                            exclusivePairs,
                          )
                        : new Set<string>();
                    const visibleOptions = (field.options ?? []).filter(
                      (opt) => !hiddenExclusiveOptions.has(opt),
                    );

                    const handleToggleOption = (opt: string) => {
                      if (mode === 'readonly') {
                        return;
                      }

                      if (isMultiSelect) {
                        const isCurrentlyChecked = selectedList.includes(opt);
                        if (isCurrentlyChecked) {
                          handleFieldChange(
                            field.key,
                            selectedList.filter((item) => item !== opt),
                          );
                        } else {
                          // Cặp loại trừ đã bị ẩn khỏi UI; chặn im lặng để chống bypass.
                          const conflict = getExclusiveConflict(opt, selectedList, exclusivePairs);
                          if (conflict) {
                            return;
                          }
                          if (maxSelect && maxSelect > 0 && selectedList.length >= maxSelect) {
                            notification.warning(
                              `Bạn chỉ được chọn tối đa ${maxSelect} phương án.`,
                            );
                            return;
                          }
                          handleFieldChange(field.key, [...selectedList, opt]);
                        }
                      } else {
                        handleFieldChange(field.key, opt);
                      }
                    };

                    const handleToggleOther = (checked: boolean) => {
                      if (mode === 'readonly') {
                        return;
                      }

                      if (isMultiSelect) {
                        if (checked) {
                          if (maxSelect && maxSelect > 0 && selectedList.length >= maxSelect) {
                            notification.warning(
                              `Bạn chỉ được chọn tối đa ${maxSelect} phương án.`,
                            );
                            return;
                          }
                          const valToAdd = otherText ? `Khác: ${otherText}` : 'Khác';
                          handleFieldChange(field.key, [
                            ...selectedList.filter((i) => i !== otherItem),
                            valToAdd,
                          ]);
                        } else {
                          handleFieldChange(
                            field.key,
                            selectedList.filter((i) => i !== otherItem),
                          );
                        }
                      } else if (checked) {
                        handleFieldChange(field.key, otherText ? `Khác: ${otherText}` : 'Khác');
                      } else {
                        handleFieldChange(field.key, '');
                      }
                    };

                    const handleOtherTextChange = (text: string) => {
                      if (mode === 'readonly') {
                        return;
                      }

                      const formatted = text.trim().length > 0 ? `Khác: ${text}` : 'Khác';

                      if (isMultiSelect) {
                        const withoutOther = selectedList.filter((i) => i !== otherItem);
                        if (
                          !isOtherSelected &&
                          maxSelect &&
                          maxSelect > 0 &&
                          withoutOther.length >= maxSelect
                        ) {
                          notification.warning(`Bạn chỉ được chọn tối đa ${maxSelect} phương án.`);
                          return;
                        }
                        handleFieldChange(field.key, [...withoutOther, formatted]);
                      } else {
                        handleFieldChange(field.key, formatted);
                      }
                    };

                    return (
                      <div className="space-y-2">
                        {isMultiSelect && exclusivePairs.length > 0 && (
                          <p className="text-[11px] text-slate-500">
                            {hiddenExclusiveOptions.size > 0
                              ? `Một số lựa chọn đang ẩn do xung đột với lựa chọn đã chọn (bỏ chọn để hiện lại): ${[
                                  ...hiddenExclusiveOptions,
                                ].join(', ')}`
                              : `Không thể chọn đồng thời: ${exclusivePairs
                                  .map((pair) => `${pair[0]} × ${pair[1]}`)
                                  .join('; ')} — lựa chọn xung đột sẽ tự ẩn`}
                          </p>
                        )}
                        {isMultiSelect && maxSelect && maxSelect > 0 && (
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>Được chọn tối đa {maxSelect} câu trả lời</span>
                            <span
                              className={
                                selectedList.length >= maxSelect
                                  ? 'font-semibold text-amber-600'
                                  : ''
                              }
                            >
                              Đã chọn: {selectedList.length}/{maxSelect}
                            </span>
                          </div>
                        )}

                        {visibleOptions.length > 0 ? (
                          visibleOptions.map((opt) => {
                            const isSelected = isMultiSelect
                              ? selectedList.includes(opt)
                              : String(currentValue) === opt;
                            const optionInputId = `${componentInstanceId}_${qBlock.id}_${opt}`;
                            const optScore = optionScoresMap.get(`${field.key}:::${opt}`);
                            return (
                              <label
                                key={opt}
                                htmlFor={optionInputId}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition ${
                                  isSelected
                                    ? 'border-accent bg-accent/5 text-accent font-semibold'
                                    : 'border-line bg-white text-slate-800 hover:border-slate-300'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <input
                                    type={isMultiSelect ? 'checkbox' : 'radio'}
                                    id={optionInputId}
                                    name={`q_${qBlock.id}`}
                                    value={opt}
                                    checked={isSelected}
                                    disabled={mode === 'readonly'}
                                    onChange={() => handleToggleOption(opt)}
                                    className="accent-accent size-4 shrink-0"
                                  />
                                  <span className="truncate">{opt}</span>
                                </div>
                                {optScore !== undefined && (
                                  <span
                                    className={`shrink-0 font-mono text-xs ${
                                      isSelected ? 'text-accent font-semibold' : 'text-slate-400'
                                    }`}
                                  >
                                    +{optScore} đ
                                  </span>
                                )}
                              </label>
                            );
                          })
                        ) : (
                          <p className="text-xs text-slate-500 italic">Chưa có lựa chọn nào.</p>
                        )}

                        {allowOther && (
                          <div
                            className={`flex items-center gap-3 rounded-lg border px-3.5 py-2 text-sm transition ${
                              isOtherSelected
                                ? 'border-accent bg-accent/5 font-semibold text-slate-900'
                                : 'border-line bg-white text-slate-800 hover:border-slate-300'
                            }`}
                          >
                            <input
                              type={isMultiSelect ? 'checkbox' : 'radio'}
                              id={`${componentInstanceId}_${qBlock.id}_other`}
                              name={`q_${qBlock.id}`}
                              checked={isOtherSelected}
                              disabled={mode === 'readonly'}
                              onChange={(e) => handleToggleOther(e.target.checked)}
                              className="accent-accent size-4 shrink-0"
                            />
                            <label
                              htmlFor={`${componentInstanceId}_${qBlock.id}_other`}
                              className="shrink-0 cursor-pointer text-slate-700"
                            >
                              Mục khác:
                            </label>
                            <input
                              type="text"
                              disabled={mode === 'readonly'}
                              value={otherText}
                              onChange={(e) => handleOtherTextChange(e.target.value)}
                              onFocus={() => {
                                if (!isOtherSelected) {
                                  handleToggleOther(true);
                                }
                              }}
                              placeholder="Câu trả lời của bạn"
                              className="hover:border-line focus:border-accent flex-1 border-b border-slate-300 bg-transparent px-1 py-0.5 text-sm text-slate-900 transition outline-none placeholder:font-normal placeholder:text-slate-400"
                            />
                            {(() => {
                              const otherScore = getOptionScore(field.key, OTHER_OPTION_VALUE);
                              return otherScore !== undefined ? (
                                <span
                                  className={`shrink-0 font-mono text-xs ${
                                    isOtherSelected ? 'text-accent font-semibold' : 'text-slate-400'
                                  }`}
                                >
                                  +{otherScore} đ
                                </span>
                              ) : null;
                            })()}
                          </div>
                        )}
                      </div>
                    );
                  })()
                ) : field.type === 'select' && control === 'scale' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {field.options && field.options.length > 0 ? (
                      field.options.map((opt) => {
                        const isSelected = String(currentValue) === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={mode === 'readonly'}
                            onClick={() => handleFieldChange(field.key, opt)}
                            className={`grid min-h-10 min-w-10 place-items-center rounded-lg border px-3 text-sm font-semibold transition ${
                              isSelected
                                ? 'border-accent bg-accent text-white shadow-xs'
                                : 'border-line bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })
                    ) : (
                      <p className="text-xs text-slate-500 italic">Chưa có nấc thang điểm nào.</p>
                    )}
                  </div>
                ) : field.type === 'file' ? (
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <QuestionFileInput
                        field={field}
                        value={currentValue}
                        disabled={mode === 'readonly'}
                        retainedFileNames={retainedFileNames}
                        serverFileErrors={serverFileErrors}
                        onChange={(val) => handleFieldChange(field.key, val)}
                      />
                    </div>
                  </div>
                ) : field.type === 'select' ? (
                  <div className="flex items-center gap-3">
                    <select
                      value={currentValue ?? ''}
                      disabled={mode === 'readonly'}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      className={`${inputBaseClass} flex-1`}
                    >
                      <option value="">Chọn một giá trị...</option>
                      {field.options?.map((opt) => {
                        const optScore = optionScoresMap.get(`${field.key}:::${opt}`);
                        return (
                          <option key={opt} value={opt}>
                            {opt} {optScore !== undefined ? `(+${optScore} đ)` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ) : field.type === 'textarea' ? (
                  <div className="flex items-start gap-3">
                    <textarea
                      rows={3}
                      value={currentValue ?? ''}
                      disabled={mode === 'readonly'}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      placeholder={field.placeholder || 'Nhập câu trả lời...'}
                      minLength={field.validation?.minLength}
                      maxLength={field.validation?.maxLength}
                      className={`${inputBaseClass} min-h-20 flex-1 resize-y`}
                    />
                  </div>
                ) : field.type === 'date' ? (
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <DateInput
                        value={currentValue ?? ''}
                        disabled={mode === 'readonly'}
                        onChange={(val) => handleFieldChange(field.key, val)}
                        placeholder={field.placeholder || 'dd/mm/yyyy'}
                        error={Boolean(error)}
                        className={inputBaseClass}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <input
                      type={field.type}
                      value={currentValue ?? ''}
                      disabled={mode === 'readonly'}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      placeholder={field.placeholder || 'Nhập câu trả lời...'}
                      min={field.type === 'number' ? field.validation?.min : undefined}
                      max={field.type === 'number' ? field.validation?.max : undefined}
                      step={
                        field.type === 'number'
                          ? field.validation?.step !== undefined
                            ? field.validation.step
                            : field.validation?.integer
                              ? '1'
                              : 'any'
                          : undefined
                      }
                      minLength={field.type === 'text' ? field.validation?.minLength : undefined}
                      maxLength={field.type === 'text' ? field.validation?.maxLength : undefined}
                      className={`${inputBaseClass} flex-1 ${
                        error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200' : ''
                      }`}
                    />
                  </div>
                )}
              </div>

              {/* Helper text or validation message */}
              {error ? (
                <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
              ) : helperText ? (
                <p className="mt-1.5 text-[11px] text-slate-500">{helperText}</p>
              ) : null}

              {/* Bình luận inline kiểu Google Docs */}
              {annotationMode && (
                <InlineThreadBox
                  threads={fieldThreads}
                  composerOpen={isComposerOpen}
                  composerText={composerText ?? ''}
                  composerPlaceholder={`Bình luận về "${field.label}"...`}
                  composerLabel={`Bình luận về trường ${field.label}`}
                  onComposerTextChange={(v) => onComposerTextChange?.(v)}
                  onComposerSave={() => onComposerSave?.()}
                  onComposerCancel={() => onComposerCancel?.()}
                  onDeleteThread={(i) => onDeleteThread?.(field.key, i)}
                />
              )}
            </div>
          );
        })
      )}

      {/* Evidence Upload Section */}
      {shouldShowEvidence && (
        <div className="border-line rounded-xl border bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                Minh chứng kèm theo
              </span>
              {isMandatory && <span className="font-bold text-rose-600">*</span>}
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {allowMultipleEvidence ? 'Cho phép nộp nhiều file' : 'Tối đa 1 file'}
            </span>
          </div>

          <p className="mt-2.5 text-xs text-slate-500">
            {allowMultipleEvidence
              ? 'Tải lên các tệp minh chứng chứng minh thành tích của bạn (PDF, PNG, JPG, tối đa 10MB/file).'
              : 'Tải lên 1 tệp minh chứng chứng minh thành tích của bạn (PDF, PNG, JPG, tối đa 10MB).'}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            multiple={allowMultipleEvidence}
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="hidden"
            onChange={handleFileSelect}
          />

          {/* Action button to add file */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={mode === 'readonly'}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 active:scale-98 disabled:opacity-50"
            >
              <Paperclip className="size-3.5 text-slate-500" />
              <span>Thêm file</span>
            </button>

            {allowMultipleEvidence && evidenceFiles.length > 1 && (
              <button
                type="button"
                disabled={mode === 'readonly'}
                onClick={handleClearAllFiles}
                className="text-xs text-rose-600 transition hover:underline disabled:opacity-50"
              >
                Xóa tất cả ({evidenceFiles.length})
              </button>
            )}
          </div>

          {/* Uploaded Files List */}
          {evidenceFiles.length > 0 && (
            <div className="mt-3.5 space-y-2">
              {evidenceFiles.map((file, idx) => {
                const clientIssue = validateEvidenceFile(file, {
                  allowedFileTypes: ['pdf', 'image'],
                  maxSizeMb: 10,
                });
                const issue = clientIssue ?? serverFileErrors?.[file.name] ?? null;
                return (
                  <div key={`${file.name}-${idx}`}>
                    <div
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2 text-xs ${
                        issue ? 'border-rose-300 bg-rose-50/70' : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText
                          className={`size-4 shrink-0 ${issue ? 'text-rose-400' : 'text-slate-400'}`}
                        />
                        <span
                          className={`truncate font-medium ${issue ? 'text-rose-800' : 'text-slate-800'}`}
                        >
                          {file.name}
                        </span>
                        <span
                          className={`shrink-0 text-[11px] ${issue ? 'text-rose-500' : 'text-slate-500'}`}
                        >
                          ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {issue ? (
                          <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-medium text-rose-700">
                            Không hợp lệ
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                            Đã đính kèm
                          </span>
                        )}
                        {mode !== 'readonly' && (
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(idx)}
                            title="Xóa tệp này"
                            className="rounded p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    {issue && (
                      <p className="mt-1 pl-1 text-[11px] font-medium text-rose-600">{issue}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
