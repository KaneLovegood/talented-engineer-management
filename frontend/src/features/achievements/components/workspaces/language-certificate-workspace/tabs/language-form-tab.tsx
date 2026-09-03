'use client';

import {
  AlertCircle,
  Edit2,
  GripVertical,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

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
  const [editingFieldIndex, setEditingFieldIndex] = useState<number | null>(null);
  const [deleteFieldIndex, setDeleteFieldIndex] = useState<number | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Local draft state for instant UI reordering without DB delay
  const [localFields, setLocalFields] = useState<AchievementAttributeField[]>(
    selectedType.attributesSchema || [],
  );

  useEffect(() => {
    setLocalFields(selectedType.attributesSchema || []);
  }, [selectedType.id, selectedType.attributesSchema]);

  const isDirty = useMemo(() => {
    const serverFields = selectedType.attributesSchema || [];
    if (localFields.length !== serverFields.length) {
      return true;
    }
    return JSON.stringify(localFields) !== JSON.stringify(serverFields);
  }, [localFields, selectedType.attributesSchema]);

  const handleSaveChanges = () => {
    onUpdateType({ attributesSchema: localFields });
  };

  const handleDiscardChanges = () => {
    setLocalFields(selectedType.attributesSchema || []);
  };

  // Field form states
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
    if (!fieldKey.trim() || !fieldLabel.trim()) {
      return;
    }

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

      if (
        minNum !== undefined ||
        maxNum !== undefined ||
        stepNum !== undefined ||
        intBool !== undefined
      ) {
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

    const normalizedKey = fieldKey.trim().toUpperCase();
    const newField: AchievementAttributeField = {
      key: normalizedKey,
      label: fieldLabel.trim(),
      type: fieldType,
      required: fieldRequired,
      placeholder: fieldPlaceholder.trim() || undefined,
      options:
        fieldType === 'select'
          ? fieldOptions
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : undefined,
      validation,
    };

    const currentSchema = [...localFields];
    if (editingFieldIndex !== null) {
      currentSchema[editingFieldIndex] = newField;
    } else {
      if (currentSchema.some((f) => f.key.toUpperCase() === normalizedKey)) {
        notification.error('Trường với khóa key này đã tồn tại.');
        return;
      }
      currentSchema.push(newField);
    }

    setLocalFields(currentSchema);
    setShowFieldDialog(false);
    resetFieldForm();
  };

  const handleDeleteField = (index: number) => {
    const currentSchema = localFields.filter((_, i) => i !== index);
    setLocalFields(currentSchema);
  };

  const handleEditField = (index: number) => {
    const field = localFields[index]!;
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

  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (!canManage) {
      return;
    }
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (!canManage || draggedIndex === null) {
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    if (!canManage || draggedIndex === null) {
      return;
    }
    e.preventDefault();
    if (draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const currentSchema = [...localFields];
    const [movedItem] = currentSchema.splice(draggedIndex, 1);
    if (movedItem) {
      currentSchema.splice(targetIndex, 0, movedItem);
      setLocalFields(currentSchema);
    }

    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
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
      {/* Saved Draft with Unpublished Changes (only shown when not dirty) */}
      {hasUnpublishedChanges && !isDirty && (
        <div className="animate-in fade-in flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 p-4 text-xs text-emerald-950 shadow-xs">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 size-4.5 shrink-0 text-emerald-700" />
            <div>
              <span className="font-bold text-emerald-900">
                Bản nháp đã lưu khác với phiên bản đang công bố:
              </span>{' '}
              Bạn đã lưu thay đổi cấu trúc trường thông tin. Nhấn nút{' '}
              <span className="font-bold">"Công bố"</span> để khóa và áp dụng cấu hình mới cho sinh
              viên nộp hồ sơ.
            </div>
          </div>
          {canManage && (
            <Button
              size="sm"
              disabled={isBusy}
              onClick={() => setShowPublishConfirm(true)}
              className="h-8 shrink-0 bg-[#0b6b3e] text-xs font-bold text-white hover:bg-[#07522f]"
            >
              <Send className="mr-1 size-3.5" /> Công bố v
              {(selectedType.currentSchemaVersion ?? 1) + 1}
            </Button>
          )}
        </div>
      )}

      {/* Local Unsaved Changes Notice */}
      {isDirty && (
        <div className="animate-in fade-in flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4.5 shrink-0 text-amber-600" />
            <div>
              <span className="font-bold text-amber-900">Bạn có thay đổi chưa lưu:</span> Vui lòng
              nhấn nút <strong className="font-bold text-amber-950">"Lưu thay đổi"</strong> để lưu
              vào bản nháp máy chủ trước khi công bố.
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={handleDiscardChanges}
              className="h-8 border-amber-300 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RotateCcw className="mr-1 size-3.5" /> Hủy
            </Button>
            <Button
              size="sm"
              disabled={isBusy}
              onClick={handleSaveChanges}
              className="h-8 bg-[#002b6b] text-xs font-bold text-white shadow-xs hover:bg-[#1a428a]"
            >
              <Save className="mr-1 size-3.5" /> Lưu thay đổi
            </Button>
          </div>
        </div>
      )}

      {/* Form Fields List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900">Các trường thông tin bổ trợ</h4>
            <p className="text-xs text-slate-500">
              Kéo thả <span className="font-mono font-bold text-slate-700">⠿</span> để sắp xếp thứ
              tự hiển thị — nhấn <strong className="text-slate-800">Lưu thay đổi</strong> khi hoàn
              tất.
            </p>
          </div>
          {canManage && (
            <Button
              onClick={() => {
                resetFieldForm();
                setShowFieldDialog(true);
              }}
              className="h-9 bg-[#002b6b] text-xs font-semibold text-white hover:bg-[#1a428a]"
            >
              <Plus className="mr-1.5 size-4" /> Thêm trường thông tin
            </Button>
          )}
        </div>

        <div className="space-y-2.5">
          {!localFields?.length ? (
            <div className="rounded-xl border border-dashed bg-slate-50 py-8 text-center text-xs text-slate-400">
              Chưa có trường thuộc tính bổ trợ nào. Sinh viên sẽ nộp theo cấu trúc chuẩn từ Cây
              Chứng chỉ (Ngôn ngữ $\rightarrow$ Chứng chỉ $\rightarrow$ Điểm).
            </div>
          ) : (
            localFields.map((field, idx) => {
              const isDragging = draggedIndex === idx;
              const isOver = dragOverIndex === idx && draggedIndex !== idx;

              return (
                <div
                  key={field.key}
                  draggable={canManage}
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={(e) => handleDrop(e, idx)}
                  onDragEnd={handleDragEnd}
                  className={`group flex items-center justify-between rounded-xl border p-3.5 transition-all duration-150 ${
                    isDragging
                      ? 'scale-[0.99] border-dashed border-[#002b6b] bg-[#edf3ff]/50 opacity-40'
                      : isOver
                        ? 'border-[#002b6b] bg-[#edf3ff]/30 shadow-xs ring-2 ring-[#002b6b]/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {/* Drag Handle */}
                    {canManage && (
                      <div
                        className="-ml-1 cursor-grab rounded-md p-1 text-slate-300 transition group-hover:text-slate-600 hover:bg-slate-100 active:cursor-grabbing"
                        title="Kéo thả để đổi thứ tự"
                      >
                        <GripVertical className="size-4.5" />
                      </div>
                    )}

                    {/* Order Index Badge */}
                    <span className="shrink-0 rounded-md bg-[#edf3ff] px-2 py-0.5 font-mono text-xs font-bold text-[#002b6b]">
                      #{idx + 1}
                    </span>

                    {/* Field Info */}
                    <div className="min-w-0 flex-1 space-y-0.5 pr-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{field.label}</span>
                        {field.required && (
                          <span className="rounded-sm bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-600">
                            Bắt buộc
                          </span>
                        )}
                        <span className="rounded-sm bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                          key: {field.key}
                        </span>
                        <span className="rounded-sm bg-[#edf3ff] px-2 py-0.5 text-[10px] font-semibold text-[#002b6b]">
                          {field.type}
                        </span>
                      </div>
                      {field.placeholder && (
                        <p className="truncate text-xs text-slate-500">
                          Gợi ý: &ldquo;{field.placeholder}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  {canManage && (
                    <div className="ml-2 flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditField(idx)}
                        className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[#002b6b]"
                        title="Sửa trường"
                      >
                        <Edit2 className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteField(idx)}
                        className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Xóa trường"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Field Create/Edit Modal */}
      {showFieldDialog && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 duration-150">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-900">
              <Sliders className="size-5 text-[#002b6b]" />
              {editingFieldIndex !== null ? 'Chỉnh sửa trường thông tin' : 'Thêm trường thông tin'}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Mã key lưu trữ (không dấu, không khoảng cách)
                </label>
                <input
                  type="text"
                  value={fieldKey}
                  disabled={editingFieldIndex !== null}
                  onChange={(e) =>
                    setFieldKey(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toUpperCase())
                  }
                  placeholder="Ví dụ: REGISTRATION_NUMBER, TEST_DATE"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Nhãn hiển thị (Label)
                </label>
                <input
                  type="text"
                  value={fieldLabel}
                  onChange={(e) => setFieldLabel(e.target.value)}
                  placeholder="Ví dụ: Số hiệu chứng chỉ / Ngày thi"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Kiểu dữ liệu nhập
                </label>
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
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Gợi ý nhập liệu (Placeholder)
                </label>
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
                <label
                  htmlFor="langFieldRequired"
                  className="cursor-pointer text-xs font-semibold text-slate-800 select-none"
                >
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
                className="h-10 border-slate-300 text-xs text-slate-700"
              >
                Hủy bỏ
              </Button>
              <Button
                onClick={handleAddField}
                disabled={isBusy}
                className="h-10 bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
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
