'use client';

import { Calendar, FileText, Hash, ListFilter, Type } from 'lucide-react';
import React from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';

const fieldClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:bg-[#f2f4f7] disabled:text-[#747782]';

const textareaClass =
  'w-full rounded-lg border border-[#c4c6d2] bg-white p-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:bg-[#f2f4f7] disabled:text-[#747782]';

export function getFieldIcon(type: AchievementAttributeField['type']) {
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

export function CriterionFieldRenderer({
  disabled = false,
  error,
  field,
  onChange,
  readOnly = false,
  showScoringBadge = false,
  value,
}: {
  disabled?: boolean;
  error?: string;
  field: AchievementAttributeField;
  onChange?: (value: unknown) => void;
  readOnly?: boolean;
  showScoringBadge?: boolean;
  value: unknown;
}) {
  const val = field.validation;
  const strValue = value !== undefined && value !== null ? String(value) : '';
  const isFullWidth = field.type === 'textarea';

  return (
    <div className={isFullWidth ? 'sm:col-span-2' : ''}>
      <label className="block">
        <span className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold text-[#191c1e]">
          <span className="flex items-center gap-1.5">
            {getFieldIcon(field.type)}
            <span>{field.label}</span>
            {field.required ? (
              <span className="text-[#ba1a1a]" title="Bắt buộc">
                *
              </span>
            ) : null}
          </span>

          {showScoringBadge && field.scoring ? (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                field.scoring.mode === 'MANUAL'
                  ? 'border border-amber-300 bg-amber-50 text-amber-900'
                  : 'border border-blue-200 bg-blue-50 text-blue-900'
              }`}
            >
              {field.scoring.mode === 'MANUAL'
                ? `Chấm tay (tối đa ${field.scoring.maxScore ?? '?'}đ)`
                : 'Điểm tự động'}
            </span>
          ) : null}
        </span>

        {field.type === 'textarea' ? (
          <textarea
            rows={3}
            value={strValue}
            disabled={disabled || readOnly}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={field.placeholder || `Nhập ${field.label.toLowerCase()}`}
            className={`${textareaClass} ${error ? 'border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-[#ba1a1a]/20' : ''}`}
          />
        ) : field.type === 'select' ? (
          <select
            value={strValue}
            disabled={disabled || readOnly}
            onChange={(e) => onChange?.(e.target.value)}
            className={`${fieldClass} ${error ? 'border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-[#ba1a1a]/20' : ''}`}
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
            value={strValue}
            disabled={disabled || readOnly}
            onChange={(e) => {
              const v = e.target.value;
              onChange?.(v === '' ? '' : Number(v));
            }}
            min={val?.min}
            max={val?.max}
            step={val?.step ?? (val?.integer ? '1' : 'any')}
            placeholder={field.placeholder || 'Nhập số'}
            className={`${fieldClass} ${error ? 'border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-[#ba1a1a]/20' : ''}`}
          />
        ) : field.type === 'date' ? (
          <input
            type="date"
            value={strValue}
            disabled={disabled || readOnly}
            onChange={(e) => onChange?.(e.target.value)}
            className={`${fieldClass} ${error ? 'border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-[#ba1a1a]/20' : ''}`}
          />
        ) : (
          <input
            type="text"
            value={strValue}
            disabled={disabled || readOnly}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder={field.placeholder || `Nhập ${field.label.toLowerCase()}`}
            className={`${fieldClass} ${error ? 'border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-[#ba1a1a]/20' : ''}`}
          />
        )}

        {/* Guidance or validation hints */}
        {field.scoring?.guidance && (
          <p className="mt-1 text-[11px] text-[#62656f]">
            <span className="font-semibold text-slate-700">Hướng dẫn:</span> {field.scoring.guidance}
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#747782]">
          {field.type === 'number' && val ? (
            <span>
              {val.min !== undefined && val.max !== undefined
                ? `Giới hạn: ${val.min} - ${val.max}`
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

        {error && (
          <p role="alert" className="mt-1 text-xs font-semibold text-[#ba1a1a]">
            {error}
          </p>
        )}
      </label>
    </div>
  );
}

