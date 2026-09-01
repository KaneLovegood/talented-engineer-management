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

interface StandardAchievementWorkspaceProps {
  selectedType: AchievementType;
  canManage: boolean;
  isBusy: boolean;
  hasUnpublishedChanges: boolean;
  onOpenEditTypeDialog: () => void;
  onOpenDeleteTypeDialog: () => void;
  onUpdateType: (input: Partial<AchievementType>) => void;
  onPublishSchema: () => void;
}

export function StandardAchievementWorkspace({
  selectedType,
  canManage,
  isBusy,
  hasUnpublishedChanges,
  onOpenEditTypeDialog,
  onOpenDeleteTypeDialog,
  onUpdateType,
  onPublishSchema,
}: StandardAchievementWorkspaceProps) {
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
      {/* Details Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between border-b pb-4 mb-4 gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Mã loại: {selectedType.code}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                Biểu mẫu thuộc tính động
              </span>
            </div>
            <h3 className="font-bold text-2xl text-slate-900 mt-1">{selectedType.name}</h3>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={onOpenEditTypeDialog}
                className="h-9 text-xs border-slate-300 text-slate-700 hover:bg-slate-100"
              >
                <Edit2 className="size-3.5 mr-1.5" /> Chỉnh sửa
              </Button>

              <Button
                variant="outline"
                onClick={onOpenDeleteTypeDialog}
                className="h-9 text-xs border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300"
              >
                <Trash2 className="size-3.5 mr-1.5" /> Xóa
              </Button>

              <Button
                disabled={isBusy || !hasUnpublishedChanges}
                onClick={() => setShowPublishConfirm(true)}
                className="bg-[#0b6b3e] text-white hover:bg-[#07522f] h-9 text-xs"
              >
                <Send className="size-3.5 mr-1.5" /> Công bố cấu trúc v{(selectedType.currentSchemaVersion ?? 1) + 1}
              </Button>
            </div>
          )}
        </div>

        {hasUnpublishedChanges && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <AlertCircle className="size-4.5 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <span className="font-bold">Thay đổi chưa công bố:</span> Bạn đang cập nhật các trường động ở chế độ nháp. Sinh viên sẽ tiếp tục sử dụng phiên bản form hiện tại (v{selectedType.currentSchemaVersion ?? 1}) cho đến khi bạn nhấn nút <span className="font-bold">Công bố</span> để khóa và áp dụng cấu hình mới.
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#434651] mb-1.5">Mô tả loại thành tích</label>
          <p className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200 min-h-[40px]">
            {selectedType.description || 'Chưa có mô tả.'}
          </p>
        </div>
      </div>

      {/* Form Builder Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b pb-4 mb-4">
          <div>
            <h4 className="font-bold text-lg text-slate-900">Các trường thông tin động</h4>
            <p className="text-xs text-slate-500">Biểu mẫu nộp thành tích của sinh viên sẽ sinh tự động các trường nhập liệu này.</p>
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
            <div className="text-center py-10 text-sm text-slate-400 border border-dashed rounded-xl bg-slate-50">
              Chưa có trường thông tin động nào. Hãy thêm trường đầu tiên.
            </div>
          ) : (
            selectedType.attributesSchema.map((field, idx) => {
              const v = field.validation;

              return (
                <div
                  key={field.key}
                  className="flex items-center justify-between p-4 rounded-xl border border-slate-200 hover:bg-slate-50/70 transition"
                >
                  <div className="flex-1 min-w-0 pr-4 space-y-1.5">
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

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {field.placeholder && <span className="truncate">Gợi ý: &ldquo;{field.placeholder}&rdquo;</span>}
                      {field.options && field.options.length > 0 && (
                        <span className="truncate">Lựa chọn: {field.options.join(', ')}</span>
                      )}

                      {/* Validation Badges */}
                      {v && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {v.min !== undefined && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-mono font-bold text-emerald-700">
                              Min: {v.min}
                            </span>
                          )}
                          {v.max !== undefined && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-mono font-bold text-emerald-700">
                              Max: {v.max}
                            </span>
                          )}
                          {v.step !== undefined && (
                            <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-mono font-bold text-blue-700">
                              Step: {v.step}
                            </span>
                          )}
                          {v.integer && (
                            <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[10px] font-bold text-purple-700">
                              Số nguyên
                            </span>
                          )}
                          {v.minLength !== undefined && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                              MinLen: {v.minLength}
                            </span>
                          )}
                          {v.maxLength !== undefined && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                              MaxLen: {v.maxLength}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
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
              );
            })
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
                  placeholder="Ví dụ: score, publicationCount"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Nhãn hiển thị (Label)</label>
                <input
                  type="text"
                  value={fieldLabel}
                  onChange={(e) => setFieldLabel(e.target.value)}
                  placeholder="Ví dụ: Điểm tổng kết / Số bài báo"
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

              {fieldType === 'select' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Các lựa chọn (Ngăn cách bởi dấu phẩy)</label>
                  <input
                    type="text"
                    value={fieldOptions}
                    onChange={(e) => setFieldOptions(e.target.value)}
                    placeholder="Ví dụ: Khá, Giỏi, Xuất sắc"
                    className={inputClass}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Gợi ý nhập liệu (Placeholder)</label>
                <input
                  type="text"
                  value={fieldPlaceholder}
                  onChange={(e) => setFieldPlaceholder(e.target.value)}
                  placeholder="Ví dụ: Nhập số lượng..."
                  className={inputClass}
                />
              </div>

              {/* Number Validation */}
              {fieldType === 'number' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <span>Quy tắc kiểm tra dữ liệu số (Validation)</span>
                    <span className="text-[11px] font-normal text-slate-500">(Tùy chọn)</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Giá trị Min</label>
                      <input
                        type="number"
                        step="any"
                        value={valMin}
                        onChange={(e) => setValMin(e.target.value)}
                        placeholder="Ví dụ: 0"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#002b6b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Giá trị Max</label>
                      <input
                        type="number"
                        step="any"
                        value={valMax}
                        onChange={(e) => setValMax(e.target.value)}
                        placeholder="Ví dụ: 100"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#002b6b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bước nhảy (Step)</label>
                      <input
                        type="number"
                        step="any"
                        value={valStep}
                        onChange={(e) => setValStep(e.target.value)}
                        placeholder="Ví dụ: 1"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#002b6b]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="valInteger"
                      checked={valInteger}
                      onChange={(e) => setValInteger(e.target.checked)}
                      className="size-4 rounded border-slate-300 text-[#002b6b]"
                    />
                    <label htmlFor="valInteger" className="text-xs font-medium text-slate-700 select-none cursor-pointer">
                      Yêu cầu số nguyên (không có phần thập phân)
                    </label>
                  </div>
                </div>
              )}

              {/* Text Validation */}
              {(fieldType === 'text' || fieldType === 'textarea') && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <span>Giới hạn độ dài ký tự (Validation)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Độ dài tối thiểu</label>
                      <input
                        type="number"
                        min="0"
                        value={valMinLength}
                        onChange={(e) => setValMinLength(e.target.value)}
                        placeholder="Ví dụ: 5"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#002b6b]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Độ dài tối đa</label>
                      <input
                        type="number"
                        min="1"
                        value={valMaxLength}
                        onChange={(e) => setValMaxLength(e.target.value)}
                        placeholder="Ví dụ: 255"
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#002b6b]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="required"
                  checked={fieldRequired}
                  onChange={(e) => setFieldRequired(e.target.checked)}
                  className="size-4 rounded border-slate-300 text-[#002b6b]"
                />
                <label htmlFor="required" className="text-xs font-semibold text-slate-800 select-none cursor-pointer">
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

      {/* Confirmation publish */}
      <ConfirmationModal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        variant="success"
        title="Xác nhận công bố cấu trúc form mới"
        description={`Công bố phiên bản cấu trúc v${(selectedType.currentSchemaVersion ?? 1) + 1} cho loại thành tích "${selectedType.name}"?`}
        note="Sau khi công bố, các form nộp mới của sinh viên sẽ tự động cập nhật theo bộ trường động này. Các dữ liệu thành tích lịch sử đã nộp ở phiên bản cũ vẫn được lưu giữ an toàn."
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
