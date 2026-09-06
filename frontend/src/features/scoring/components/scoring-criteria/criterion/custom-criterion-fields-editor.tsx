'use client';

import { ArrowDown, ArrowUp, Edit2, Grid3X3, Plus, Sparkles, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type {
  AchievementAttributeField,
  AttributeFieldType,
  AttributeFieldValidation,
} from '@/features/achievements/types/achievement.types';
import { CriterionScoringGroupEditor } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-group-editor';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

const fieldClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const labelClass = 'mb-1.5 block text-xs font-semibold text-[#191c1e]';

export function slugifyKey(label: string): string {
  const normalized = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (!normalized || !/^[A-Z]/.test(normalized)) {
    return `FIELD_${normalized || Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }
  return normalized;
}

export function generateUniqueKey(label: string, existingKeys: Set<string>): string {
  const base = slugifyKey(label);
  if (!existingKeys.has(base)) {
    return base;
  }
  let index = 2;
  while (existingKeys.has(`${base}_${index}`)) {
    index++;
  }
  return `${base}_${index}`;
}

export const FIELD_TYPE_LABELS: Record<AttributeFieldType, string> = {
  text: 'Nội dung ngắn',
  textarea: 'Nội dung dài',
  number: 'Số',
  date: 'Ngày tháng',
  select: 'Chọn từ danh sách',
};

let groupIdCounter = 0;
function generateGroupId(prefix: string): string {
  groupIdCounter += 1;
  return `group_${prefix}_${Date.now()}_${groupIdCounter}`;
}

export function CustomCriterionFieldsEditor({
  fields,
  onChange,
  onScoringGroupChange,
  onScoringGroupRemove,
  scoringGroups = [],
}: {
  fields: AchievementAttributeField[];
  onChange: (fields: AchievementAttributeField[]) => void;
  onScoringGroupChange: (group: ScoringGroup) => void;
  onScoringGroupRemove: (groupId: string) => void;
  scoringGroups?: ScoringGroup[];
}) {
  const [showDialog, setShowDialog] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  // Form states inside Add/Edit Field modal
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<AttributeFieldType>('text');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldPlaceholder, setFieldPlaceholder] = useState('');
  const [fieldOptionsText, setFieldOptionsText] = useState('');

  // Validation rules
  const [valMin, setValMin] = useState('');
  const [valMax, setValMax] = useState('');
  const [valStep, setValStep] = useState('');
  const [valInteger, setValInteger] = useState(false);
  const [valMinLength, setValMinLength] = useState('');
  const [valMaxLength, setValMaxLength] = useState('');

  const editingField = editingIndex !== null ? fields[editingIndex] : null;

  // Map non-matrix scoring groups by fieldKey
  const fieldScoringGroups = useMemo(() => {
    const map = new Map<string, ScoringGroup>();
    scoringGroups.forEach((g) => {
      if (g.method !== 'MATRIX') {
        map.set(g.fieldKey, g);
      }
    });
    return map;
  }, [scoringGroups]);

  // Matrix scoring groups
  const matrixGroups = useMemo(() => {
    return scoringGroups.filter((g) => g.method === 'MATRIX');
  }, [scoringGroups]);

  const openAddDialog = () => {
    setEditingIndex(null);
    setFieldLabel('');
    setFieldType('text');
    setFieldRequired(false);
    setFieldPlaceholder('');
    setFieldOptionsText('');
    setValMin('');
    setValMax('');
    setValStep('');
    setValInteger(false);
    setValMinLength('');
    setValMaxLength('');
    setShowDialog(true);
  };

  const openEditDialog = (index: number) => {
    const f = fields[index];
    if (!f) {
      return;
    }
    setEditingIndex(index);
    setFieldLabel(f.label);
    setFieldType(f.type);
    setFieldRequired(Boolean(f.required));
    setFieldPlaceholder(f.placeholder ?? '');
    setFieldOptionsText(f.options?.join(', ') ?? '');

    const v = f.validation;
    setValMin(v?.min !== undefined ? String(v.min) : '');
    setValMax(v?.max !== undefined ? String(v.max) : '');
    setValStep(v?.step !== undefined ? String(v.step) : '');
    setValInteger(Boolean(v?.integer));
    setValMinLength(v?.minLength !== undefined ? String(v.minLength) : '');
    setValMaxLength(v?.maxLength !== undefined ? String(v.maxLength) : '');
    setShowDialog(true);
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= fields.length) {
      return;
    }
    const next = [...fields];
    const [item] = next.splice(index, 1);
    if (item) {
      next.splice(target, 0, item);
      onChange(next);
    }
  };

  const handleDelete = (index: number) => {
    const f = fields[index];
    if (!f) {
      return;
    }
    const next = fields.filter((_, i) => i !== index);
    onChange(next);
    // Also remove associated scoring groups
    const associatedGroup = fieldScoringGroups.get(f.key);
    if (associatedGroup) {
      onScoringGroupRemove(associatedGroup.id);
    }
  };

  const handleToggleScoring = (field: AchievementAttributeField, checked: boolean) => {
    const existingGroup = fieldScoringGroups.get(field.key);
    if (!checked) {
      if (existingGroup) {
        onScoringGroupRemove(existingGroup.id);
      }
    } else if (!existingGroup) {
      const id = generateGroupId(field.key.toLowerCase());
      if (field.type === 'select') {
        onScoringGroupChange({
          id,
          fieldKey: field.key,
          method: 'TIERS',
          tiers: (field.options ?? []).map((opt) => ({
            optionValue: opt,
            score: 1,
          })),
        });
      } else {
        onScoringGroupChange({
          id,
          fieldKey: field.key,
          method: 'TIERS',
          tiers: [{ min: 0, minInclusive: true, max: undefined, maxInclusive: false, score: 1 }],
        });
      }
    }
  };

  const handleAddMatrix = () => {
    const eligibleFields = fields.filter((f) => f.type === 'number' || f.type === 'select');
    if (eligibleFields.length < 2) {
      notification.error('Cần ít nhất 2 trường số hoặc danh sách lựa chọn để tạo ma trận.');
      return;
    }
    const primary = eligibleFields[0];
    const secondary = eligibleFields[1];
    if (!primary || !secondary) {
      return;
    }
    const id = generateGroupId('matrix');
    onScoringGroupChange({
      id,
      fieldKey: primary.key,
      secondaryFieldKey: secondary.key,
      method: 'MATRIX',
      matrix: [],
    });
  };

  const handleSaveField = () => {
    if (!fieldLabel.trim()) {
      notification.error('Vui lòng nhập tên trường thông tin.');
      return;
    }

    if (fieldType === 'select') {
      const opts = fieldOptionsText
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);
      if (opts.length === 0) {
        notification.error(
          'Vui lòng nhập ít nhất một lựa chọn cho danh sách (cách nhau bởi dấu phẩy).',
        );
        return;
      }
    }

    let validation: AttributeFieldValidation | undefined = undefined;
    if (fieldType === 'number') {
      const minNum = valMin.trim() !== '' ? Number(valMin) : undefined;
      const maxNum = valMax.trim() !== '' ? Number(valMax) : undefined;
      const stepNum = valStep.trim() !== '' ? Number(valStep) : undefined;
      if (minNum !== undefined && isNaN(minNum)) {
        notification.error('Giá trị tối thiểu phải là số hợp lệ.');
        return;
      }
      if (maxNum !== undefined && isNaN(maxNum)) {
        notification.error('Giá trị tối đa phải là số hợp lệ.');
        return;
      }
      if (minNum !== undefined && maxNum !== undefined && minNum > maxNum) {
        notification.error('Giá trị tối thiểu không thể lớn hơn giá trị tối đa.');
        return;
      }
      if (stepNum !== undefined && (isNaN(stepNum) || stepNum <= 0)) {
        notification.error('Bước nhảy phải là số dương lớn hơn 0.');
        return;
      }
      if (minNum !== undefined || maxNum !== undefined || stepNum !== undefined || valInteger) {
        validation = {
          min: minNum,
          max: maxNum,
          step: stepNum,
          integer: valInteger || undefined,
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
        validation = { minLength: minLen, maxLength: maxLen };
      }
    }

    const nextFields = [...fields];

    if (editingIndex !== null && editingField) {
      const updatedField: AchievementAttributeField = {
        ...editingField,
        label: fieldLabel.trim(),
        type: fieldType,
        required: fieldRequired,
        placeholder: fieldPlaceholder.trim() || undefined,
        options:
          fieldType === 'select'
            ? fieldOptionsText
                .split(',')
                .map((o) => o.trim())
                .filter(Boolean)
            : undefined,
        validation,
      };
      nextFields[editingIndex] = updatedField;
    } else {
      const existingKeys = new Set(fields.map((f) => f.key));
      const newKey = generateUniqueKey(fieldLabel, existingKeys);
      const newField: AchievementAttributeField = {
        key: newKey,
        label: fieldLabel.trim(),
        type: fieldType,
        required: fieldRequired,
        placeholder: fieldPlaceholder.trim() || undefined,
        options:
          fieldType === 'select'
            ? fieldOptionsText
                .split(',')
                .map((o) => o.trim())
                .filter(Boolean)
            : undefined,
        validation,
      };
      nextFields.push(newField);
    }

    onChange(nextFields);
    setShowDialog(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="text-sm font-bold text-[#191c1e]">Thông tin sinh viên cần nộp</h4>
          <p className="text-xs text-[#62656f]">
            Định nghĩa các trường sinh viên cần khai báo và cấu hình cách chấm điểm tương ứng ngay
            bên dưới mỗi trường.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={openAddDialog}
          className="h-9 border-[#395ca5]/50 text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]/60"
        >
          <Plus className="mr-1 size-3.5" /> Thêm trường thông tin
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-[#fcfdff] p-6 text-center text-xs text-[#747782]">
          Chưa có trường thông tin nào. Nhấn <strong>Thêm trường thông tin</strong> để bắt đầu.
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((field, index) => {
            const isScoreable = field.type === 'number' || field.type === 'select';
            const scoringGroup = fieldScoringGroups.get(field.key);
            const isScored = Boolean(scoringGroup);

            return (
              <div
                key={field.key}
                className="rounded-xl border border-[#e0e3e6] bg-white p-4 shadow-2xs transition hover:border-[#395ca5]/40"
              >
                {/* Field Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#191c1e]">{field.label}</span>
                      <span className="font-mono text-[10px] text-slate-400">({field.key})</span>
                      {field.required ? (
                        <span className="rounded bg-[#ffdad6] px-1.5 py-0.5 text-[10px] font-semibold text-[#93000a]">
                          Bắt buộc
                        </span>
                      ) : null}
                      <span className="rounded bg-[#f2f4f7] px-2 py-0.5 text-[11px] font-medium text-[#434651]">
                        {FIELD_TYPE_LABELS[field.type]}
                      </span>
                      {isScored && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#d7f5e5] px-2 py-0.5 text-[10px] font-bold text-[#0b6b3e]">
                          <Sparkles className="size-2.5" /> Đang dùng tính điểm
                        </span>
                      )}
                    </div>
                    {field.placeholder ? (
                      <p className="mt-0.5 truncate text-[11px] text-[#747782]">
                        Gợi ý: {field.placeholder}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMove(index, 'up')}
                      disabled={index === 0}
                      aria-label="Di chuyển lên"
                      className="grid size-7 place-items-center rounded text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(index, 'down')}
                      disabled={index === fields.length - 1}
                      aria-label="Di chuyển xuống"
                      className="grid size-7 place-items-center rounded text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditDialog(index)}
                      aria-label="Chỉnh sửa trường"
                      className="grid size-7 place-items-center rounded text-slate-500 hover:bg-slate-100"
                    >
                      <Edit2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(index)}
                      aria-label="Xóa trường"
                      className="grid size-7 place-items-center rounded text-rose-500 hover:bg-rose-50"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Scoring Checkbox (only for number or select) */}
                {isScoreable && (
                  <div className="mt-3 border-t border-[#f1f5f9] pt-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#002b6b]">
                      <input
                        type="checkbox"
                        checked={isScored}
                        onChange={(e) => handleToggleScoring(field, e.target.checked)}
                        className="size-4 rounded border-[#c4c6d2] text-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                      />
                      <span>Dùng trường này để chấm điểm</span>
                    </label>

                    {/* Inline Group Editor if enabled */}
                    {isScored && scoringGroup && (
                      <CriterionScoringGroupEditor
                        field={field}
                        allFields={fields}
                        group={scoringGroup}
                        onChange={onScoringGroupChange}
                        onRemove={() => onScoringGroupRemove(scoringGroup.id)}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 2-Field Combination / Matrix Section */}
      <div className="mt-6 rounded-xl border border-[#c4c6d2]/70 bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 text-sm font-bold text-[#191c1e]">
              <Grid3X3 className="size-4 text-[#002b6b]" />
              Chấm điểm kết hợp 2 trường (Ma trận 2 chiều)
            </h4>
            <p className="text-xs text-[#62656f]">
              Dùng cho các tiêu chí cần kết hợp 2 yếu tố (ví dụ: Loại chứng chỉ × Khoảng điểm, hoặc
              Cấp thi × Giải thưởng).
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleAddMatrix}
            className="h-8 border-[#395ca5]/50 text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]/60"
          >
            <Plus className="mr-1 size-3.5" /> Thêm bảng ma trận
          </Button>
        </div>

        {matrixGroups.length > 0 && (
          <div className="mt-4 space-y-4">
            {matrixGroups.map((mg) => {
              const pField = fields.find((f) => f.key === mg.fieldKey) ?? {
                key: mg.fieldKey,
                label: mg.fieldKey,
                type: 'select',
              };
              return (
                <CriterionScoringGroupEditor
                  key={mg.id}
                  field={pField}
                  allFields={fields}
                  group={mg}
                  onChange={onScoringGroupChange}
                  onRemove={() => onScoringGroupRemove(mg.id)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Field Modal */}
      {showDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setShowDialog(false)}
          />
          <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#c4c6d2] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] px-5 py-4">
              <h3 className="text-base font-bold text-[#191c1e]">
                {editingIndex !== null ? 'Chỉnh sửa trường thông tin' : 'Thêm trường thông tin'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDialog(false)}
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
                  onChange={(e) => setFieldType(e.target.value as AttributeFieldType)}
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
                    className="w-full rounded-lg border border-[#c4c6d2] p-2.5 text-xs outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                  />
                </div>
              )}

              {fieldType === 'number' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-2.5">
                  <div className="flex flex-col">
                    <label className={`${labelClass} flex items-center justify-between`}>
                      <span>Giá trị tối thiểu</span>
                      <span className="text-[10px] font-normal text-[#62656f]">(tùy chọn)</span>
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
                      <span className="text-[10px] font-normal text-[#62656f]">(tùy chọn)</span>
                    </label>
                    <input
                      type="number"
                      value={valMax}
                      onChange={(e) => setValMax(e.target.value)}
                      placeholder="10"
                      className={fieldClass}
                    />
                  </div>
                  <div className="flex flex-col">
                    <label className={`${labelClass} flex items-center justify-between`}>
                      <span>Bước nhảy</span>
                      <span className="text-[10px] font-normal text-[#62656f]">(tùy chọn)</span>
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
                <label className="flex cursor-pointer items-center gap-2 font-medium text-[#191c1e]">
                  <input
                    type="checkbox"
                    checked={fieldRequired}
                    onChange={(e) => setFieldRequired(e.target.checked)}
                    className="size-4 rounded border-[#c4c6d2] text-[#002b6b]"
                  />
                  <span>Bắt buộc sinh viên phải nhập</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#e2e8f0] bg-[#f8fafc] px-5 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDialog(false)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveField}
                className="bg-[#002b6b] text-white hover:bg-[#002257]"
              >
                {editingIndex !== null ? 'Cập nhật' : 'Thêm trường'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
