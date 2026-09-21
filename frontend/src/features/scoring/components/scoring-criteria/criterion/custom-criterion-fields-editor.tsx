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
  'h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm font-normal text-fg outline-none transition hover:border-slate-400/80 focus:border-accent focus:ring-1 focus:ring-accent/25';

const labelClass = 'mb-1.5 block text-xs font-semibold text-fg';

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
      const minNum = valMin.trim() !== '' ? Number(valMin) : 0;
      const maxNum = valMax.trim() !== '' ? Number(valMax) : 100;
      const stepNum = valStep.trim() !== '' ? Number(valStep) : 0.01;
      if (isNaN(minNum)) {
        notification.error('Giá trị tối thiểu phải là số hợp lệ.');
        return;
      }
      if (isNaN(maxNum)) {
        notification.error('Giá trị tối đa phải là số hợp lệ.');
        return;
      }
      if (minNum > maxNum) {
        notification.error('Giá trị tối thiểu không thể lớn hơn giá trị tối đa.');
        return;
      }
      if (isNaN(stepNum) || stepNum <= 0) {
        notification.error('Bước nhảy phải là số dương lớn hơn 0.');
        return;
      }
      validation = {
        min: minNum,
        max: maxNum,
        step: stepNum,
        integer: valInteger || undefined,
      };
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
          <h4 className="text-fg text-sm font-bold">Thông tin sinh viên cần nộp</h4>
          <p className="text-fg-subtle text-xs">
            Định nghĩa các trường sinh viên cần khai báo và cấu hình cách chấm điểm tương ứng ngay
            bên dưới mỗi trường.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={openAddDialog}
          className="border-accent/50 text-accent hover:bg-accent-soft/60 h-9 text-xs font-semibold"
        >
          <Plus className="mr-1 size-3.5" /> Thêm trường thông tin
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="border-line-strong bg-bg text-fg-subtle rounded-lg border border-dashed p-6 text-center text-xs">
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
                className="border-line hover:border-accent/40 rounded-xl border bg-white p-4 shadow-2xs transition"
              >
                {/* Field Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-fg text-xs font-bold">{field.label}</span>
                      {field.required ? (
                        <span className="bg-danger-soft text-danger rounded px-1.5 py-0.5 text-[10px] font-semibold">
                          Bắt buộc
                        </span>
                      ) : null}
                      <span className="bg-surface-2 text-fg-muted rounded px-2 py-0.5 text-[11px] font-medium">
                        {FIELD_TYPE_LABELS[field.type]}
                      </span>
                      {isScored && (
                        <span className="bg-ok-soft text-ok inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold">
                          <Sparkles className="size-2.5" /> Đang dùng tính điểm
                        </span>
                      )}
                    </div>
                    {field.placeholder ? (
                      <p className="text-fg-subtle mt-0.5 truncate text-[11px]">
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
                  <div className="border-line mt-3 border-t pt-3">
                    <label className="text-accent inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={isScored}
                        onChange={(e) => handleToggleScoring(field, e.target.checked)}
                        className="border-line-strong text-accent focus:ring-accent/20 size-4 rounded focus:ring-1"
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
      <div className="border-line-strong/70 mt-6 rounded-xl border bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="text-fg flex items-center gap-2 text-sm font-bold">
              <Grid3X3 className="text-accent size-4" />
              Chấm điểm kết hợp 2 trường (Ma trận 2 chiều)
            </h4>
            <p className="text-fg-subtle text-xs">
              Dùng cho các tiêu chí cần kết hợp 2 yếu tố (ví dụ: Loại chứng chỉ × Khoảng điểm, hoặc
              Cấp thi × Giải thưởng).
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleAddMatrix}
            className="border-accent/50 text-accent hover:bg-accent-soft/60 h-8 text-xs font-semibold"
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
          <div className="border-line-strong relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl">
            <div className="border-line flex items-center justify-between border-b px-5 py-4">
              <h3 className="text-fg text-base font-bold">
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
                className="bg-accent hover:bg-accent-strong text-white"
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
