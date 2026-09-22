'use client';

import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileText,
  Hash,
  Info,
  ListFilter,
  Type,
  Upload,
  X,
} from 'lucide-react';
import React, { useState } from 'react';

import { InfoTooltip } from '@/components/ui/form-field';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';

const fieldClass =
  'h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm font-normal text-fg outline-none transition hover:border-slate-400/80 focus:border-accent focus:ring-1 focus:ring-accent/25 disabled:bg-surface-2';

const textareaClass =
  'w-full rounded-lg border border-line-strong bg-white p-3 text-sm font-normal text-fg outline-none transition hover:border-slate-400/80 focus:border-accent focus:ring-1 focus:ring-accent/25';

function getFieldIcon(type: AchievementAttributeField['type']) {
  switch (type) {
    case 'number':
      return <Hash className="text-accent size-3.5" />;
    case 'date':
      return <Calendar className="text-ok size-3.5" />;
    case 'select':
      return <ListFilter className="text-warn size-3.5" />;
    case 'textarea':
      return <FileText className="text-fg-subtle size-3.5" />;
    default:
      return <Type className="text-accent size-3.5" />;
  }
}

export function CriterionStudentFormPreview({
  allowMultipleEvidence = false,
  criterionDescription,
  criterionName,
  fields,
  isMandatory,
  maxScore,
  weight = 1,
}: {
  allowMultipleEvidence?: boolean;
  criterionDescription?: string;
  criterionName: string;
  fields: AchievementAttributeField[];
  isMandatory?: boolean;
  maxScore?: number;
  weight?: number;
}) {
  const [testValues, setTestValues] = useState<Record<string, string>>({});
  const [testFiles, setTestFiles] = useState<File[]>([]);

  const handleValueChange = (key: string, value: string) => {
    setTestValues((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div
      className={`space-y-5 rounded-xl border p-5 shadow-xs transition-colors duration-200 ${
        isMandatory ? 'bg-danger-soft border-red-300' : 'border-line-strong bg-bg'
      }`}
    >
      {/* Header Info */}
      <div className="border-line border-b pb-4">
        {/* Title & Mandatory / Optional Badge */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-fg text-base font-bold sm:text-lg">
            {criterionName || 'Tên tiêu chí'}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isMandatory ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-accent'
            }`}
          >
            {isMandatory ? 'Tiêu chí bắt buộc' : 'Tiêu chí cộng thêm'}
          </span>
        </div>

        {/* Scoring Meta Badges (Max Score & Weight) */}
        {((maxScore !== undefined && !isNaN(maxScore) && maxScore > 0) ||
          (weight !== undefined && !isNaN(weight) && weight > 0)) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {maxScore !== undefined && !isNaN(maxScore) && maxScore > 0 ? (
              <span className="bg-surface-2 text-accent inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium">
                Điểm tối đa: <strong className="ml-1 font-bold">{maxScore} điểm</strong>
              </span>
            ) : null}
            {weight !== undefined && !isNaN(weight) && weight > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                <span>
                  Trọng số: <strong className="font-bold text-slate-800">{weight}</strong>
                </span>
                <InfoTooltip description="Trọng số đại diện cho mức độ quan trọng của tiêu chí này (Điểm thực nhận = Điểm tiêu chí × Trọng số)." />
              </span>
            ) : null}
          </div>
        )}

        {/* Description & Guidelines Card */}
        {criterionDescription ? (
          <div className="border-line bg-bg text-fg-muted mt-3 rounded-lg border p-3 text-xs leading-relaxed">
            <div className="flex items-start gap-2">
              <Info className="text-accent mt-0.5 size-4 shrink-0" />
              <p className="flex-1 whitespace-pre-line">{criterionDescription}</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Dynamic Fields */}
      {fields.length === 0 ? (
        <div className="border-line-strong text-fg-subtle rounded-lg border border-dashed bg-white px-4 py-8 text-center text-xs">
          Chưa có thông tin sinh viên cần nộp được định nghĩa.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => {
            const val = field.validation;
            const currentVal = testValues[field.key] ?? '';
            const isFullWidth = field.type === 'textarea';

            return (
              <div key={field.key} className={isFullWidth ? 'sm:col-span-2' : ''}>
                <label className="block">
                  <span className="text-fg mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
                    {getFieldIcon(field.type)}
                    <span>{field.label}</span>
                    {field.required ? (
                      <span className="text-danger" title="Bắt buộc">
                        *
                      </span>
                    ) : null}
                  </span>

                  {field.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={currentVal}
                      onChange={(e) => handleValueChange(field.key, e.target.value)}
                      placeholder={field.placeholder || `Nhập ${field.label.toLowerCase()}`}
                      className={textareaClass}
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={currentVal}
                      onChange={(e) => handleValueChange(field.key, e.target.value)}
                      className={fieldClass}
                    >
                      <option value="">-- Chọn {field.label.toLowerCase()} --</option>
                      {(field.options ?? []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'number' ? (
                    <input
                      type="number"
                      value={currentVal}
                      onChange={(e) => handleValueChange(field.key, e.target.value)}
                      min={val?.min}
                      max={val?.max}
                      step={val?.step ?? (val?.integer ? '1' : 'any')}
                      placeholder={field.placeholder || `Nhập số`}
                      className={fieldClass}
                    />
                  ) : field.type === 'date' ? (
                    <input
                      type="date"
                      value={currentVal}
                      onChange={(e) => handleValueChange(field.key, e.target.value)}
                      className={fieldClass}
                    />
                  ) : (
                    <input
                      type="text"
                      value={currentVal}
                      onChange={(e) => handleValueChange(field.key, e.target.value)}
                      placeholder={field.placeholder || `Nhập ${field.label.toLowerCase()}`}
                      className={fieldClass}
                    />
                  )}

                  {/* Validation hints */}
                  <div className="text-fg-subtle mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    {field.type === 'number' && val ? (
                      <span>
                        {val.min !== undefined && val.max !== undefined
                          ? `Giới hạn: từ ${val.min} đến ${val.max}`
                          : val.min !== undefined
                            ? `Tối thiểu: ${val.min}`
                            : val.max !== undefined
                              ? `Tối đa: ${val.max}`
                              : ''}
                        {val.integer ? ' (Số nguyên)' : ''}
                      </span>
                    ) : null}
                    {(field.type === 'text' || field.type === 'textarea') && val ? (
                      <span>
                        {val.minLength !== undefined && val.maxLength !== undefined
                          ? `Độ dài: ${val.minLength} - ${val.maxLength} ký tự`
                          : val.minLength !== undefined
                            ? `Tối thiểu: ${val.minLength} ký tự`
                            : val.maxLength !== undefined
                              ? `Tối đa: ${val.maxLength} ký tự`
                              : ''}
                      </span>
                    ) : null}
                  </div>
                </label>
              </div>
            );
          })}
        </div>
      )}

      {/* Mock Evidence Upload */}
      <div className="border-line-strong rounded-xl border bg-white p-4">
        <label className="block">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-fg text-xs font-semibold">
              MINH CHỨNG KÈM THEO <span className="text-danger">*</span>
            </span>
            <span className="text-fg-subtle text-[11px] font-medium">
              {allowMultipleEvidence ? 'Cho phép nộp nhiều tệp' : 'Tối đa 1 tệp'}
            </span>
          </div>
          <div className="border-line-strong hover:bg-bg flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition">
            <Upload className="text-accent size-8" />
            <p className="text-accent mt-2 text-xs font-semibold">
              {allowMultipleEvidence
                ? 'Kéo thả hoặc nhấn để chọn các tệp minh chứng'
                : 'Kéo thả hoặc nhấn để chọn tệp minh chứng'}
            </p>
            <p className="text-fg-subtle mt-1 text-[11px]">
              Hỗ trợ tệp PDF, PNG, JPG, JPEG (tối đa 10MB/tệp)
            </p>
            <input
              type="file"
              multiple={allowMultipleEvidence}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                if (files.length) {
                  setTestFiles(allowMultipleEvidence ? (prev) => [...prev, ...files] : files);
                }
              }}
              className="mt-3 cursor-pointer text-xs"
            />
            {testFiles.length > 0 ? (
              <div className="mt-3 w-full max-w-md text-left">
                <div className="text-ok mb-1.5 flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="size-4" />
                    Đã chọn thử ({testFiles.length} tệp):
                  </span>
                  {allowMultipleEvidence && testFiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setTestFiles([])}
                      className="text-[11px] text-red-600 hover:underline"
                    >
                      Xóa tất cả
                    </button>
                  )}
                </div>
                <div className="max-h-36 space-y-1.5 overflow-y-auto">
                  {testFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="border-line-strong/60 bg-bg text-fg flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="text-accent size-3.5 shrink-0" />
                        <span className="truncate font-medium">{file.name}</span>
                        <span className="text-fg-subtle shrink-0 text-[10px]">
                          ({(file.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTestFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-fg-subtle hover:bg-surface-2 ml-2 shrink-0 rounded p-1 hover:text-red-600"
                        title="Xóa tệp này"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </label>
        <div className="bg-danger-soft text-danger mt-3 flex items-start gap-2 rounded-lg p-2.5 text-[11px]">
          <AlertCircle className="size-4 shrink-0" />
          <span>
            <strong>Chế độ xem trước:</strong> Chọn tệp thử nghiệm để kiểm tra trải nghiệm sinh
            viên. Hệ thống không tải tệp lên máy chủ hay lưu thành tích thật.
          </span>
        </div>
      </div>
    </div>
  );
}
