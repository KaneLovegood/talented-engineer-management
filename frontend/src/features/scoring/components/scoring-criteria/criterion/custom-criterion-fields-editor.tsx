'use client';

import {
  ArrowDown,
  ArrowUp,
  Edit2,
  Grid3X3,
  Layers,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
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
  file: 'Tải tệp lên',
};

export function getScoringRuleSummary(
  group: ScoringGroup,
  field: AchievementAttributeField,
  allFields?: AchievementAttributeField[],
): string {
  if (group.method === 'LINEAR' && group.linear) {
    const { threshold, baseScore, unitSize, pointsPerUnit, bonusThreshold, bonusScore, cap } =
      group.linear;
    let text = `Từ ${threshold ?? 0}: ${baseScore ?? 0}đ (mỗi +${unitSize ?? 1} được +${pointsPerUnit ?? 0}đ)`;
    if (bonusThreshold !== undefined && bonusScore !== undefined) {
      text += ` • ≥${bonusThreshold}: +${bonusScore}đ`;
    }
    const rawCap =
      cap !== undefined && cap !== null && String(cap).trim() !== '' ? Number(cap) : undefined;
    if (rawCap !== undefined && !Number.isNaN(rawCap) && rawCap > 0) {
      text += ` • Tối đa ${rawCap}đ`;
    }
    return text;
  }
  if (group.method === 'TIERS') {
    const tiers = group.tiers ?? [];
    if (field.type === 'select') {
      const parts = tiers
        .filter((t) => t.optionValue !== undefined)
        .map((t) => `${t.optionValue} (${t.score > 0 ? `+${t.score}` : t.score}đ)`);
      return parts.length > 0 ? parts.join(', ') : 'Chưa cấu hình mức điểm';
    }
    return `${tiers.length} mức điểm thiết lập`;
  }
  if (group.method === 'MATRIX') {
    const secField = allFields?.find((f) => f.key === group.secondaryFieldKey);
    return `Bảng tra với "${secField?.label ?? group.secondaryFieldKey ?? 'chưa chọn'}" (${(group.matrix ?? []).length} ô)`;
  }
  return 'Chưa cấu hình chi tiết';
}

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
  const [expandedFieldKey, setExpandedFieldKey] = useState<string | null>(null);
  const [expandedMatrixId, setExpandedMatrixId] = useState<string | null>(null);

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

  const eligibleFieldsForMatrix = useMemo(() => {
    return fields.filter((f) => f.type === 'number' || f.type === 'select');
  }, [fields]);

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
    if (eligibleFieldsForMatrix.length < 2) {
      notification.error('Cần ít nhất 2 trường số hoặc danh sách lựa chọn để tạo ma trận.');
      return;
    }
    const primary = eligibleFieldsForMatrix[0];
    const secondary = eligibleFieldsForMatrix[1];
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
    setExpandedMatrixId(id);
    notification.success(
      `Đã thêm ma trận kết hợp giữa "${primary.label}" và "${secondary.label}".`,
    );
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
      {/* Section Header with Actions */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5">
          <h4 className="text-sm font-bold text-slate-900">
            2. Danh sách trường thông tin & Quy tắc chấm điểm
          </h4>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SimpleTooltip
            content={
              eligibleFieldsForMatrix.length >= 2
                ? 'Thêm quy tắc bảng tra 2 điều kiện kết hợp giữa 2 trường thông tin'
                : 'Cần có ít nhất 2 trường kiểu Số hoặc Danh sách lựa chọn để tạo bảng tra'
            }
          >
            <Button
              type="button"
              variant="outline"
              onClick={handleAddMatrix}
              className="h-8 gap-1.5 rounded-lg border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900"
            >
              <Grid3X3 className="size-3.5 text-slate-500" />
              <span>Thêm bảng tra 2 điều kiện</span>
              {matrixGroups.length > 0 && (
                <span className="py-0.2 ml-1 rounded-full bg-slate-100 px-1.5 font-mono text-[10px] text-slate-600">
                  {matrixGroups.length}
                </span>
              )}
            </Button>
          </SimpleTooltip>

          <SimpleTooltip content="Thêm trường dữ liệu sinh viên cần khai báo">
            <Button
              type="button"
              onClick={openAddDialog}
              className="h-8 gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white shadow-2xs hover:bg-slate-800"
            >
              <Plus className="size-3.5 text-white" />
              <span>Thêm trường thông tin</span>
            </Button>
          </SimpleTooltip>
        </div>
      </div>

      {/* Primary Table or Clean Empty State */}
      {fields.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center sm:p-12">
          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl border border-slate-200/90 bg-white text-slate-400 shadow-2xs">
              <Layers className="size-6 text-slate-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Chưa có trường thông tin nào</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Nhấn nút bên dưới để thêm các trường sinh viên cần khai báo và thiết lập quy tắc
                tính điểm.
              </p>
            </div>
            <SimpleTooltip content="Thêm trường thông tin đầu tiên cho biểu mẫu">
              <Button
                type="button"
                variant="outline"
                onClick={openAddDialog}
                className="mt-1 h-8.5 gap-1.5 rounded-lg border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 hover:text-slate-900"
              >
                <Plus className="size-3.5 text-slate-500" />
                <span>Thêm trường thông tin đầu tiên</span>
              </Button>
            </SimpleTooltip>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="w-12 px-3 py-3 text-center">
                    #
                  </th>
                  <th scope="col" className="min-w-[180px] px-4 py-3">
                    Trường thông tin
                  </th>
                  <th scope="col" className="w-28 px-3 py-3">
                    Kiểu dữ liệu
                  </th>
                  <th scope="col" className="w-24 px-3 py-3 text-center">
                    Bắt buộc
                  </th>
                  <th scope="col" className="min-w-[260px] px-4 py-3">
                    Quy tắc tính điểm
                  </th>
                  <th scope="col" className="w-28 px-3 py-3 text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fields.map((field, index) => {
                  const isScoreable = field.type === 'number' || field.type === 'select';
                  const scoringGroup = fieldScoringGroups.get(field.key);
                  const isScored = Boolean(scoringGroup);
                  const isExpanded = expandedFieldKey === field.key;
                  const ruleSummary = scoringGroup
                    ? getScoringRuleSummary(scoringGroup, field, fields)
                    : '';

                  return (
                    <React.Fragment key={field.key}>
                      <tr
                        className={`transition-colors hover:bg-slate-50/60 ${
                          isExpanded ? 'bg-slate-50/50' : ''
                        }`}
                      >
                        {/* STT */}
                        <td className="px-3 py-3 text-center font-mono text-xs text-slate-400">
                          {index + 1}
                        </td>

                        {/* Trường thông tin */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900">{field.label}</span>
                            <span className="font-mono text-[10px] text-slate-400">
                              ({field.key})
                            </span>
                          </div>
                          {field.placeholder ? (
                            <div
                              className="mt-0.5 max-w-[240px] truncate text-[11px] text-slate-400"
                              title={field.placeholder}
                            >
                              Gợi ý: {field.placeholder}
                            </div>
                          ) : null}
                        </td>

                        {/* Kiểu dữ liệu */}
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {FIELD_TYPE_LABELS[field.type]}
                          </span>
                        </td>

                        {/* Bắt buộc */}
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          {field.required ? (
                            <span className="rounded border border-rose-100 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                              Bắt buộc
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Tùy chọn</span>
                          )}
                        </td>

                        {/* Quy tắc tính điểm */}
                        <td className="px-4 py-3">
                          {!isScoreable ? (
                            <span className="text-[11px] text-slate-300 italic">Không áp dụng</span>
                          ) : !isScored ? (
                            <SimpleTooltip content="Thiết lập quy tắc tính điểm cho trường này">
                              <button
                                type="button"
                                onClick={() => {
                                  handleToggleScoring(field, true);
                                  setExpandedFieldKey(field.key);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-dashed border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-500 hover:text-slate-900"
                              >
                                <Plus className="size-3 text-slate-400" />
                                <span>Thiết lập điểm</span>
                              </button>
                            </SimpleTooltip>
                          ) : scoringGroup ? (
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                <span className="shrink-0 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800">
                                  {scoringGroup.method === 'TIERS'
                                    ? 'Mức điểm cố định'
                                    : scoringGroup.method === 'LINEAR'
                                      ? 'Mức điểm tăng/giảm'
                                      : 'Bảng tra 2 điều kiện'}
                                </span>
                                <span
                                  className="truncate font-mono text-[11px] text-slate-600"
                                  title={ruleSummary}
                                >
                                  {ruleSummary}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <SimpleTooltip
                                  content={
                                    isExpanded
                                      ? 'Thu gọn bảng quy tắc'
                                      : 'Mở cấu hình quy tắc tính điểm'
                                  }
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedFieldKey(isExpanded ? null : field.key)
                                    }
                                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                                      isExpanded
                                        ? 'border-slate-900 bg-slate-900 text-white'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                                    }`}
                                  >
                                    <Settings2 className="size-3" />
                                    <span>{isExpanded ? 'Thu gọn' : 'Chỉnh sửa'}</span>
                                  </button>
                                </SimpleTooltip>
                                <SimpleTooltip content="Xóa quy tắc tính điểm này">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onScoringGroupRemove(scoringGroup.id);
                                      if (isExpanded) {
                                        setExpandedFieldKey(null);
                                      }
                                    }}
                                    className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 aria-hidden="true" className="size-3" />
                                  </button>
                                </SimpleTooltip>
                              </div>
                            </div>
                          ) : null}
                        </td>

                        {/* Thao tác */}
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-0.5">
                            <SimpleTooltip content="Di chuyển trường lên trên">
                              <button
                                type="button"
                                onClick={() => handleMove(index, 'up')}
                                disabled={index === 0}
                                className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20"
                              >
                                <ArrowUp className="size-3.5" />
                              </button>
                            </SimpleTooltip>
                            <SimpleTooltip content="Di chuyển trường xuống dưới">
                              <button
                                type="button"
                                onClick={() => handleMove(index, 'down')}
                                disabled={index === fields.length - 1}
                                className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20"
                              >
                                <ArrowDown className="size-3.5" />
                              </button>
                            </SimpleTooltip>
                            <SimpleTooltip content="Chỉnh sửa thông tin trường">
                              <button
                                type="button"
                                onClick={() => openEditDialog(index)}
                                className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                              >
                                <Edit2 className="size-3.5" />
                              </button>
                            </SimpleTooltip>
                            <SimpleTooltip content="Xóa trường thông tin này">
                              <button
                                type="button"
                                onClick={() => handleDelete(index)}
                                className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </SimpleTooltip>
                          </div>
                        </td>
                      </tr>

                      {/* Sub-row: Inline Rule Configuration Editor */}
                      {isExpanded && scoringGroup && (
                        <tr className="border-b border-slate-200 bg-slate-50/70">
                          <td colSpan={6} className="p-3 sm:p-4">
                            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-slate-900">
                                    Thiết lập chi tiết quy tắc tính điểm cho:
                                  </span>
                                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                                    {field.label}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setExpandedFieldKey(null)}
                                  className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                                >
                                  Thu gọn
                                </button>
                              </div>
                              <CriterionScoringGroupEditor
                                field={field}
                                allFields={fields}
                                group={scoringGroup}
                                onChange={onScoringGroupChange}
                                onRemove={() => {
                                  onScoringGroupRemove(scoringGroup.id);
                                  setExpandedFieldKey(null);
                                }}
                                onDone={() => setExpandedFieldKey(null)}
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Matrix Scoring Rules (Seamlessly Integrated) */}
      {matrixGroups.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <div className="flex items-center gap-2">
            <Grid3X3 className="size-3.5 text-slate-700" />
            <h5 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
              Quy tắc ma trận phối hợp 2 trường ({matrixGroups.length})
            </h5>
          </div>

          <div className="space-y-3">
            {matrixGroups.map((mg) => {
              const pField = fields.find((f) => f.key === mg.fieldKey) ?? {
                key: mg.fieldKey,
                label: mg.fieldKey,
                type: 'select',
              };
              const sField = fields.find((f) => f.key === mg.secondaryFieldKey);
              const isExpanded = expandedMatrixId === mg.id;

              return (
                <div
                  key={mg.id}
                  className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 p-3 sm:px-4">
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-bold text-slate-800">
                        {pField.label} × {sField?.label ?? mg.secondaryFieldKey ?? 'Chưa chọn'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        ({(mg.matrix ?? []).length} ô điểm)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <SimpleTooltip
                        content={isExpanded ? 'Thu gọn bảng ma trận' : 'Mở bảng chỉnh sửa ma trận'}
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedMatrixId(isExpanded ? null : mg.id)}
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition ${
                            isExpanded
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <Settings2 className="size-3" />
                          <span>{isExpanded ? 'Thu gọn' : 'Chỉnh sửa ma trận'}</span>
                        </button>
                      </SimpleTooltip>
                      <SimpleTooltip content="Xóa ma trận này">
                        <button
                          type="button"
                          onClick={() => {
                            onScoringGroupRemove(mg.id);
                            if (isExpanded) {
                              setExpandedMatrixId(null);
                            }
                          }}
                          className="grid size-7 place-items-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </SimpleTooltip>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-4">
                      <CriterionScoringGroupEditor
                        field={pField}
                        allFields={fields}
                        group={mg}
                        onChange={onScoringGroupChange}
                        onRemove={() => {
                          onScoringGroupRemove(mg.id);
                          setExpandedMatrixId(null);
                        }}
                        onDone={() => setExpandedMatrixId(null)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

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
