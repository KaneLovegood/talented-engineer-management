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
} from 'lucide-react';
import { useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';

import { CriterionFieldRenderer } from './criterion-field-renderer';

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
  criterionDescription,
  criterionName,
  fields,
  isMandatory,
  maxScore,
}: {
  criterionDescription?: string;
  criterionName: string;
  fields: AchievementAttributeField[];
  isMandatory?: boolean;
  maxScore?: number;
}) {
  const [testValues, setTestValues] = useState<Record<string, string>>({});
  const [testFileName, setTestFileName] = useState<string | null>(null);

  const handleValueChange = (key: string, value: string) => {
    setTestValues((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-5 rounded-xl border border-[#c4c6d2] bg-[#fcfdff] p-5 shadow-xs">
      {/* Header Info */}
      <div className="border-b border-[#e0e3e6] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                isMandatory ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#e9efff] text-[#002b6b]'
              }`}
            >
              {isMandatory ? 'Tiêu chí bắt buộc' : 'Tiêu chí tự chọn'}
            </span>
            {maxScore !== undefined && !isNaN(maxScore) && maxScore > 0 ? (
              <span className="rounded-md bg-[#e8edf5] px-2.5 py-1 text-xs font-semibold text-[#395ca5]">
                Điểm tối đa: {maxScore} điểm
              </span>
            ) : null}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#747782]">
            <Info className="size-3.5" /> Giao diện sinh viên nhìn thấy khi nộp
          </span>
        </div>
        <h3 className="mt-2 text-lg font-bold text-[#191c1e]">{criterionName || 'Tên tiêu chí'}</h3>
        {criterionDescription ? (
          <p className="mt-1 text-xs leading-relaxed text-[#434651]">{criterionDescription}</p>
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
          {fields.map((field) => (
            <CriterionFieldRenderer
              key={field.key}
              field={field}
              value={testValues[field.key]}
              onChange={(val) => handleValueChange(field.key, String(val ?? ''))}
              showScoringBadge
            />
          ))}
        </div>
      )}

      {/* Mock Evidence Upload */}
      <div className="rounded-xl border border-[#c4c6d2] bg-white p-4">
        <label className="block">
          <span className="mb-2 block text-xs font-semibold text-[#191c1e]">
            MINH CHỨNG KÈM THEO <span className="text-[#ba1a1a]">*</span>
          </span>
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#c4c6d2] p-6 text-center transition hover:bg-[#f7f9fc]">
            <Upload className="size-8 text-[#395ca5]" />
            <p className="mt-2 text-xs font-semibold text-[#002b6b]">
              Kéo thả hoặc nhấn để chọn tệp minh chứng
            </p>
            <p className="mt-1 text-[11px] text-[#747782]">
              Hỗ trợ tệp PDF, PNG, JPG, JPEG (tối đa 10MB)
            </p>
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setTestFileName(file.name);
                }
              }}
              className="mt-3 cursor-pointer text-xs"
            />
            {testFileName ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#0b6b3e]">
                <CheckCircle2 className="size-4" /> Đã chọn thử: {testFileName}
              </p>
            ) : null}
          </div>
        </label>
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#fff8f7] p-2.5 text-[11px] text-[#93000a]">
          <AlertCircle className="size-4 shrink-0" />
          <span>
            <strong>Chế độ xem trước:</strong> Chọn tệp thử nghiệm để kiểm tra trải nghiệm sinh viên.
            Hệ thống không tải tệp lên máy chủ hay lưu thành tích thật.
          </span>
        </div>
      </div>
    </div>
  );
}

