'use client';

import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { FIELD_TYPE_LABELS } from '../lib/field-key-utils';
import type { CustomFieldsFormState } from '../hooks/use-custom-fields-state';

const fieldClass =
  'h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm font-normal text-fg outline-none transition hover:border-slate-400/80 focus:border-accent focus:ring-1 focus:ring-accent/25';

const labelClass = 'mb-1.5 block text-xs font-semibold text-fg';

interface FieldFormDialogProps {
  isEditing: boolean;
  formState: CustomFieldsFormState;
  onClose: () => void;
  onSave: () => void;
}

export function FieldFormDialog({ formState, isEditing, onClose, onSave }: FieldFormDialogProps) {
  const {
    fieldLabel,
    fieldOptionsText,
    fieldPlaceholder,
    fieldRequired,
    fieldType,
    setFieldLabel,
    setFieldOptionsText,
    setFieldPlaceholder,
    setFieldRequired,
    setFieldType,
    setValMax,
    setValMin,
    setValStep,
    valMax,
    valMin,
    valStep,
  } = formState;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="border-line-strong relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl">
        <div className="border-line flex items-center justify-between border-b px-5 py-4">
          <h3 className="text-fg text-base font-bold">
            {isEditing ? 'Chỉnh sửa trường thông tin' : 'Thêm trường thông tin'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <div>
            <label className={labelClass}>TÊN HIỂN THỊ *</label>
            <input
              type="text"
              value={fieldLabel}
              onChange={(e) => setFieldLabel(e.target.value)}
              placeholder="Ví dụ: Điểm GPA, Số giờ tình nguyện..."
              className={fieldClass}
            />
          </div>
          <div>
            <label className={labelClass}>KIỂU DỮ LIỆU *</label>
            <select
              value={fieldType}
              onChange={(e) => setFieldType(e.target.value as typeof fieldType)}
              className={fieldClass}
            >
              {Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          {fieldType === 'select' && (
            <div>
              <label className={labelClass}>
                DANH SÁCH LỰA CHỌN (cách nhau bởi dấu phẩy) *
              </label>
              <textarea
                rows={3}
                value={fieldOptionsText}
                onChange={(e) => setFieldOptionsText(e.target.value)}
                placeholder="Ví dụ: Xuất sắc, Giỏi, Khá, Trung bình"
                className="border-line-strong focus:border-accent focus:ring-accent/20 w-full rounded-lg border p-2.5 text-xs outline-none focus:ring-2"
              />
            </div>
          )}
          {fieldType === 'number' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-2.5">
              <div className="flex flex-col">
                <label className={`${labelClass} flex items-center justify-between`}>
                  <span>Giá trị tối thiểu</span>
                  <span className="text-fg-subtle text-[10px] font-normal">(tùy chọn)</span>
                </label>
                <input
                  type="number"
                  value={valMin}
                  onChange={(e) => setValMin(e.target.value)}
                  placeholder="0"
                  className={fieldClass}
                />
              </div>
              <div className="flex flex-col">
                <label className={`${labelClass} flex items-center justify-between`}>
                  <span>Giá trị tối đa</span>
                  <span className="text-fg-subtle text-[10px] font-normal">(tùy chọn)</span>
                </label>
                <input
                  type="number"
                  value={valMax}
                  onChange={(e) => setValMax(e.target.value)}
                  placeholder="100"
                  className={fieldClass}
                />
              </div>
              <div className="flex flex-col">
                <label className={`${labelClass} flex items-center justify-between`}>
                  <span>Bước nhảy</span>
                  <span className="text-fg-subtle text-[10px] font-normal">(tùy chọn)</span>
                </label>
                <input
                  type="number"
                  step="any"
                  value={valStep}
                  onChange={(e) => setValStep(e.target.value)}
                  placeholder="0.01"
                  className={fieldClass}
                />
              </div>
            </div>
          )}
          <div>
            <label className={labelClass}>GỢI Ý NHẬP CHO TRƯỜNG THÔNG TIN NÀY</label>
            <input
              type="text"
              value={fieldPlaceholder}
              onChange={(e) => setFieldPlaceholder(e.target.value)}
              placeholder="Ví dụ: Nhập thang điểm 4.0..."
              className={fieldClass}
            />
          </div>
          <div>
            <label className="text-fg flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={fieldRequired}
                onChange={(e) => setFieldRequired(e.target.checked)}
                className="border-line-strong text-accent size-4 rounded"
              />
              <span>Bắt buộc sinh viên phải nhập</span>
            </label>
          </div>
        </div>
        <div className="border-line bg-bg flex items-center justify-end gap-2 border-t px-5 py-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onSave}
            className="bg-accent hover:bg-accent-strong text-white"
          >
            {isEditing ? 'Cập nhật' : 'Thêm trường'}
          </Button>
        </div>
      </div>
    </div>
  );
}
