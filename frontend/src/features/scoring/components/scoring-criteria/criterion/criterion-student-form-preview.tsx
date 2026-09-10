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
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:bg-[#f2f4f7]';

const textareaClass =
  'w-full rounded-lg border border-[#c4c6d2] bg-white p-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

function getFieldIcon(type: AchievementAttributeField['type']) {
  switch (type) {
    case 'number':
      return <Hash className="size-3.5 text-[#395ca5]" />;
    case 'date':
      return <Calendar className="size-3.5 text-[#0b6b3e]" />;
    case 'select':
      return <ListFilter className="size-3.5 text-[#d97706]" />;
    case 'textarea':
      return <FileText className="size-3.5 text-[#62656f]" />;
    default:
      return <Type className="size-3.5 text-[#002b6b]" />;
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
        isMandatory
          ? 'border-red-300 bg-[#fffbfc]'
          : 'border-[#c4c6d2] bg-[#fcfdff]'
      }`}
    >
      {/* Header Info */}
      <div className="border-b border-[#e0e3e6] pb-4">
        {/* Title & Mandatory / Optional Badge */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-bold text-[#191c1e] sm:text-lg">
            {criterionName || 'Tên tiêu chí'}
          </h3>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isMandatory ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#e9efff] text-[#002b6b]'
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
              <span className="inline-flex items-center rounded-md bg-[#e8edf5] px-2.5 py-1 text-xs font-medium text-[#395ca5]">
                Điểm tối đa: <strong className="ml-1 font-bold">{maxScore} điểm</strong>
              </span>
            ) : null}
            {weight !== undefined && !isNaN(weight) && weight > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                <span>
                  Trọng số: <strong className="font-bold text-slate-800">{weight}</strong>
                </span>
                <InfoTooltip
                  description="Trọng số đại diện cho mức độ quan trọng của tiêu chí này (Điểm thực nhận = Điểm tiêu chí × Trọng số)."
                />
              </span>
            ) : null}
          </div>
        )}

        {/* Description & Guidelines Card */}
        {criterionDescription ? (
          <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-[#f8fafc] p-3 text-xs leading-relaxed text-[#434651]">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 size-4 shrink-0 text-[#002b6b]" />
              <p className="flex-1 whitespace-pre-line">{criterionDescription}</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Dynamic Fields */}
      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-white px-4 py-8 text-center text-xs text-[#747782]">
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
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#191c1e]">
                    {getFieldIcon(field.type)}
                    <span>{field.label}</span>
                    {field.required ? (
                      <span className="text-[#ba1a1a]" title="Bắt buộc">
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
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#747782]">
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
      <div className="rounded-xl border border-[#c4c6d2] bg-white p-4">
        <label className="block">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#191c1e]">
              MINH CHỨNG KÈM THEO <span className="text-[#ba1a1a]">*</span>
            </span>
            <span className="text-[11px] font-medium text-[#62656f]">
              {allowMultipleEvidence ? 'Cho phép nộp nhiều tệp' : 'Tối đa 1 tệp'}
            </span>
          </div>
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#c4c6d2] p-6 text-center transition hover:bg-[#f7f9fc]">
            <Upload className="size-8 text-[#395ca5]" />
            <p className="mt-2 text-xs font-semibold text-[#002b6b]">
              {allowMultipleEvidence
                ? 'Kéo thả hoặc nhấn để chọn các tệp minh chứng'
                : 'Kéo thả hoặc nhấn để chọn tệp minh chứng'}
            </p>
            <p className="mt-1 text-[11px] text-[#747782]">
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
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#0b6b3e]">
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
                      className="flex items-center justify-between rounded-lg border border-[#c4c6d2]/60 bg-[#f7f9fc] px-2.5 py-1.5 text-xs text-[#191c1e]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="size-3.5 shrink-0 text-[#395ca5]" />
                        <span className="truncate font-medium">{file.name}</span>
                        <span className="shrink-0 text-[10px] text-[#747782]">
                          ({(file.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTestFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="ml-2 shrink-0 rounded p-1 text-[#747782] hover:bg-[#eceef1] hover:text-red-600"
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
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#fff8f7] p-2.5 text-[11px] text-[#93000a]">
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
