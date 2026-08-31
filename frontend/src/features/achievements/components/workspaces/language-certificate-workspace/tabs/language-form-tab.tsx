'use client';

import {
  AlertCircle,
  Edit2,
  Plus,
  Send,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type {
  AchievementAttributeField,
  AchievementType,
  AttributeFieldValidation,
} from '@/features/achievements/types/achievement.types';
import { notification } from '@/lib/notification';

const inputClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

interface LanguageFormTabProps {
  selectedType: AchievementType;
  canManage: boolean;
  isBusy: boolean;
  hasUnpublishedChanges: boolean;
  onUpdateType: (input: Partial<AchievementType>) => void;
  onPublishSchema: () => void;
}

export function LanguageFormTab({
  selectedType,
  canManage,
  isBusy,
  hasUnpublishedChanges,
  onUpdateType,
  onPublishSchema,
}: LanguageFormTabProps) {
  const [showFieldDialog, setShowFieldDialog] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);

  // Field form states
  const [editingFieldIndex, setEditingFieldIndex] = useState<number | null>(null);
  const [fieldKey, setFieldKey] = useState('');
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<AchievementAttributeField['type']>('text');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldOptions, setFieldOptions] = useState('');
  const [fieldPlaceholder, setFieldPlaceholder] = useState('');

  // Validation rules states
  const [valMin, setValMin] = useState('');
  const [valMax, setValMax] = useState('');
  const [valStep, setValStep] = useState('');
  const [valInteger, setValInteger] = useState(false);
  const [valMinLength, setValMinLength] = useState('');
  const [valMaxLength, setValMaxLength] = useState('');

  const handleAddField = () => {
    if (!fieldKey.trim() || !fieldLabel.trim()) return;

    let validation: AttributeFieldValidation | undefined = undefined;

    if (fieldType === 'number') {
      const minNum = valMin.trim() !== '' ? Number(valMin) : undefined;
      const maxNum = valMax.trim() !== '' ? Number(valMax) : undefined;
      const stepNum = valStep.trim() !== '' ? Number(valStep) : undefined;
      const intBool = valInteger ? true : undefined;

      if (minNum !== undefined && isNaN(minNum)) {
        notification.error('Giá trị Min phải là số hợp lệ.');
        return;
      }
      if (maxNum !== undefined && isNaN(maxNum)) {
        notification.error('Giá trị Max phải là số hợp lệ.');
        return;
      }
      if (minNum !== undefined && maxNum !== undefined && minNum > maxNum) {
        notification.error('Giá trị tối thiểu (Min) không thể lớn hơn giá trị tối đa (Max).');
        return;
      }
      if (stepNum !== undefined && (isNaN(stepNum) || stepNum <= 0)) {
        notification.error('Bước nhảy (Step) phải là số dương lớn hơn 0.');
        return;
      }

      if (minNum !== undefined || maxNum !== undefined || stepNum !== undefined || intBool !== undefined) {
        validation = {
          min: minNum,
          max: maxNum,
          step: stepNum,
          integer: intBool,
        };
      }
    } else if (fieldType === 'text' || fieldType === 'textarea') {
      const minLen = valMinLength.trim() !== '' ? Number(valMinLength) : undefined;
      const maxLen = valMaxLength.trim() !== '' ? Number(valMaxLength) : undefined;

      if (minLen !== undefined && maxLen !== undefined && minLen > maxLen) {
        notification.error('Độ dài tối thiểu không thể lớn hơn độ dài tối đa.');
        return;
      }

      if (minLen !== undefined || maxLen !== undefined) {
        validation = {
          minLength: minLen,
          maxLength: maxLen,
        };
      }
    }

    const newField: AchievementAttributeField = {
      key: fieldKey.trim(),
      label: fieldLabel.trim(),
      type: fieldType,
      required: fieldRequired,
      placeholder: fieldPlaceholder.trim() || undefined,
      options: fieldType === 'select' ? fieldOptions.split(',').map((o) => o.trim()).filter(Boolean) : undefined,
      validation,
    };

    const currentSchema = [...(selectedType.attributesSchema || [])];
    if (editingFieldIndex !== null) {
      currentSchema[editingFieldIndex] = newField;
    } else {
      if (currentSchema.some((f) => f.key === newField.key)) {
        notification.error('Trường với khóa key này đã tồn tại.');
        return;
      }
      currentSchema.push(newField);
    }

    onUpdateType({ attributesSchema: currentSchema });
    setShowFieldDialog(false);
    resetFieldForm();
  };

  const handleDeleteField = (index: number) => {
    const currentSchema = (selectedType.attributesSchema || []).filter((_, i) => i !== index);
    onUpdateType({ attributesSchema: currentSchema });
  };

  const handleEditField = (index: number) => {
    const field = selectedType.attributesSchema[index]!;
    setEditingFieldIndex(index);
    setFieldKey(field.key);
    setFieldLabel(field.label);
    setFieldType(field.type);
    setFieldRequired(Boolean(field.required));
    setFieldOptions(field.options?.join(', ') ?? '');
    setFieldPlaceholder(field.placeholder ?? '');

    const v = field.validation;
    setValMin(v?.min !== undefined ? String(v.min) : '');
    setValMax(v?.max !== undefined ? String(v.max) : '');
    setValStep(v?.step !== undefined ? String(v.step) : '');
    setValInteger(Boolean(v?.integer));
    setValMinLength(v?.minLength !== undefined ? String(v.minLength) : '');
    setValMaxLength(v?.maxLength !== undefined ? String(v.maxLength) : '');

    setShowFieldDialog(true);
  };

  const resetFieldForm = () => {
    setEditingFieldIndex(null);
    setFieldKey('');
    setFieldLabel('');
    setFieldType('text');
    setFieldRequired(false);
    setFieldOptions('');
    setFieldPlaceholder('');
    setValMin('');
    setValMax('');
    setValStep('');
    setValInteger(false);
    setValMinLength('');
    setValMaxLength('');
  };

  return (
    <div className="space-y-6">
      {hasUnpublishedChanges && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="size-4.5 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <span className="font-bold">Thay đổi trường động chưa công bố:</span> Bạn đang cập nhật các trường form chung ở chế độ nháp.
            </div>
          </div>
          {canManage && (
            <Button
              size="sm"
              disabled={isBusy}
              onClick={() => setShowPublishConfirm(true)}
              className="bg-[#0b6b3e] text-white hover:bg-[#07522f] h-8 text-xs font-bold shrink-0"
            >
              <Send className="size-3.5 mr-1" /> Công bố v{(selectedType.currentSchemaVersion ?? 1) + 1}
            </Button>
          )}
        </div>
      )}

      {/* Form Fields List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b pb-4 mb-4">
          <div>
            <h4 className="font-bold text-base text-slate-900">Các trường thông tin bổ trợ</h4>
            <p className="text-xs text-slate-500">
              Các trường thuộc tính dùng chung hiển thị bên cạnh bộ chọn đa tầng Ngôn ngữ & Chứng chỉ.
            </p>
          </div>
          {canManage && (
            <Button
              onClick={() => {
                resetFieldForm();
                setShowFieldDialog(true);
              }}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a] h-9 text-xs font-semibold"
            >
              <Plus className="size-4 mr-1.5" /> Thêm trường thông tin
            </Button>
          )}
        </div>

        <div className="space-y-3">
          {!(selectedType.attributesSchema?.length) ? (
            <div className="text-center py-8 text-xs text-slate-400 border border-dashed rounded-xl bg-slate-50">
              Chưa có trường thuộc tính bổ trợ nào. Sinh viên sẽ nộp theo cấu trúc chuẩn từ Cây Chứng chỉ (Ngôn ngữ $\rightarrow$ Chứng chỉ $\rightarrow$ Điểm).
            </div>
          ) : (
            selectedType.attributesSchema.map((field, idx) => (
              <div
                key={field.key}
                className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition"
              >
                <div className="flex-1 min-w-0 pr-4 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{field.label}</span>
                    {field.required && (
                      <span className="text-[10px] font-bold bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded-sm">
                        Bắt buộc
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-sm">
                      key: {field.key}
                    </span>
                    <span className="text-[10px] font-semibold text-[#002b6b] bg-[#edf3ff] px-2 py-0.5 rounded-sm">
                      {field.type}
                    </span>
                  </div>
                  {field.placeholder && (
                    <p className="text-xs text-slate-500">Gợi ý: &ldquo;{field.placeholder}&rdquo;</p>
                  )}
                </div>

                {canManage && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEditField(idx)}
                      className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#002b6b] transition"
                      title="Sửa trường"
                    >
                      <Edit2 className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteField(idx)}
                      className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                      title="Xóa trường"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Field Create/Edit Modal */}
      {showFieldDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Sliders className="size-5 text-[#002b6b]" />
              {editingFieldIndex !== null ? 'Chỉnh sửa trường thông tin' : 'Thêm trường thông tin'}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Mã key lưu trữ (không dấu, không khoảng cách)</label>
                <input
                  type="text"
                  value={fieldKey}
                  disabled={editingFieldIndex !== null}
                  onChange={(e) => setFieldKey(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                  placeholder="Ví dụ: registrationNumber, testDate"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Nhãn hiển thị (Label)</label>
                <input
                  type="text"
                  value={fieldLabel}
                  onChange={(e) => setFieldLabel(e.target.value)}
                  placeholder="Ví dụ: Số hiệu chứng chỉ / Ngày thi"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Kiểu dữ liệu nhập</label>
                <select
                  value={fieldType}
                  onChange={(e) => setFieldType(e.target.value as any)}
                  className={inputClass}
                >
                  <option value="text">Chữ (Text)</option>
                  <option value="number">Số (Number)</option>
                  <option value="date">Ngày (Date)</option>
                  <option value="select">Chọn lựa (Select)</option>
                  <option value="textarea">Đoạn văn dài (Textarea)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Gợi ý nhập liệu (Placeholder)</label>
                <input
                  type="text"
                  value={fieldPlaceholder}
                  onChange={(e) => setFieldPlaceholder(e.target.value)}
                  placeholder="Ví dụ: Nhập số hiệu..."
                  className={inputClass}
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="langFieldRequired"
                  checked={fieldRequired}
                  onChange={(e) => setFieldRequired(e.target.checked)}
                  className="size-4 rounded border-slate-300 text-[#002b6b]"
                />
                <label htmlFor="langFieldRequired" className="text-xs font-semibold text-slate-800 select-none cursor-pointer">
                  Bắt buộc nhập khi sinh viên nộp hồ sơ
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setShowFieldDialog(false);
                  resetFieldForm();
                }}
                className="h-10 text-xs border-slate-300 text-slate-700"
              >
                Hủy bỏ
              </Button>
              <Button
                onClick={handleAddField}
                disabled={isBusy}
                className="h-10 text-xs bg-[#002b6b] text-white hover:bg-[#1a428a]"
              >
                Lưu lại
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Publish */}
      <ConfirmationModal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        variant="success"
        title="Xác nhận công bố cấu trúc form mới"
        description={`Công bố phiên bản cấu trúc v${(selectedType.currentSchemaVersion ?? 1) + 1} cho loại thành tích "${selectedType.name}"?`}
        confirmText="Xác nhận công bố"
        isLoading={isBusy}
        onConfirm={() => {
          setShowPublishConfirm(false);
          onPublishSchema();
        }}
      />
    </div>
  );
}
