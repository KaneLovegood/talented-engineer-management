'use client';

import {
  ArrowDown,
  ArrowUp,
  Edit2,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type {
  AchievementAttributeField,
  AttributeFieldType,
  AttributeFieldValidation,
} from '@/features/achievements/types/achievement.types';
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

const FIELD_TYPE_LABELS: Record<AttributeFieldType, string> = {
  text: 'Nội dung ngắn',
  textarea: 'Nội dung dài',
  number: 'Số',
  date: 'Ngày tháng',
  select: 'Chọn từ danh sách',
};

export function CustomCriterionFieldsEditor({
  fields,
  isSystemMode = false,
  onChange,
  onToggleScoringField,
  protectedKeys = new Set<string>(),
  scoringMetricCodes = new Set<string>(),
}: {
  fields: AchievementAttributeField[];
  isSystemMode?: boolean;
  onChange: (fields: AchievementAttributeField[]) => void;
  onToggleScoringField?: (fieldKey: string, enabled: boolean) => void;
  protectedKeys?: Set<string>;
  scoringMetricCodes?: Set<string>;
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

  // Scoring configuration
  const [scoringMode, setScoringMode] = useState<'NONE' | 'AUTO' | 'MANUAL'>('NONE');
  const [scoringMaxScore, setScoringMaxScore] = useState('5');
  const [scoringGuidance, setScoringGuidance] = useState('');

  const editingField = editingIndex !== null ? fields[editingIndex] : null;
  const isEditingProtected = editingField ? protectedKeys.has(editingField.key) : false;

  const openAddDialog = () => {
    setEditingIndex(null);
    setFieldLabel('');
    setFieldType('text');
    setFieldRequired(false);
    setFieldPlaceholder('');
    setFieldOptionsText('');
    setScoringMode('NONE');
    setScoringMaxScore('5');
    setScoringGuidance('');
    setValMin('');
    setValMax('');
    setValStep('');
    setValInteger(false);
    setValMinLength('');
    setValMaxLength('');
    setShowDialog(true);
  };

  const openEditDialog = (index: number) => {
    const f = fields[index]!;
    setEditingIndex(index);
    setFieldLabel(f.label);
    setFieldType(f.type);
    setFieldRequired(Boolean(f.required));
    setFieldPlaceholder(f.placeholder ?? '');
    setFieldOptionsText(f.options?.join(', ') ?? '');
    const metricCode = f.mapsTo ?? f.key;
    const isAutoScored = scoringMetricCodes.has(metricCode);

    if (f.scoring?.mode === 'MANUAL') {
      setScoringMode('MANUAL');
      setScoringMaxScore(String(f.scoring.maxScore ?? 5));
      setScoringGuidance(f.scoring.guidance ?? '');
    } else if (f.scoring?.mode === 'AUTO' || isAutoScored) {
      setScoringMode('AUTO');
      setScoringMaxScore('5');
      setScoringGuidance('');
    } else {
      setScoringMode('NONE');
      setScoringMaxScore('5');
      setScoringGuidance('');
    }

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
    if (protectedKeys.has(f.key)) {
      notification.error('Không thể xóa trường phục vụ quy cách chấm hệ thống.');
      return;
    }
    const next = fields.filter((_, i) => i !== index);
    onChange(next);
    if (onToggleScoringField) {
      onToggleScoringField(f.mapsTo ?? f.key, false);
    }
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
        notification.error('Vui lòng nhập ít nhất một lựa chọn cho danh sách (cách nhau bởi dấu phẩy).');
        return;
      }
    }

    let validation: AttributeFieldValidation | undefined = undefined;
    if (fieldType === 'number') {
      const minNum = valMin.trim() !== '' ? Number(valMin) : undefined;
      const maxNum = valMax.trim() !== '' ? Number(valMax) : undefined;
      const stepNum = valStep.trim() !== '' ? Number(valStep) : undefined;
      if (minNum !== undefined && isNaN(minNum)) {
        notification.error('Giá trị Min phải là số hợp lệ.');
        return;
      }
      if (maxNum !== undefined && isNaN(maxNum)) {
        notification.error('Giá trị Max phải là số hợp lệ.');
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

    const scoringConfig =
      !isSystemMode && scoringMode === 'AUTO'
        ? { mode: 'AUTO' as const }
        : !isSystemMode && scoringMode === 'MANUAL'
        ? {
            mode: 'MANUAL' as const,
            maxScore: Number(scoringMaxScore) > 0 ? Number(scoringMaxScore) : 5,
            guidance: scoringGuidance.trim() || undefined,
          }
        : undefined;

    const nextFields = [...fields];
    let mapsToToUse: string;

    if (editingIndex !== null && editingField) {
      mapsToToUse = editingField.mapsTo ?? editingField.key;
      const updatedField: AchievementAttributeField = {
        ...editingField,
        label: fieldLabel.trim(),
        type: isEditingProtected ? editingField.type : fieldType,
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
        scoring: scoringConfig,
        mapsTo: mapsToToUse,
      };
      nextFields[editingIndex] = updatedField;
    } else {
      const existingKeys = new Set(fields.map((f) => f.key));
      const keyToUse = generateUniqueKey(fieldLabel, existingKeys);
      mapsToToUse = keyToUse;
      const newField: AchievementAttributeField = {
        key: keyToUse,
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
        scoring: scoringConfig,
        mapsTo: mapsToToUse,
      };
      nextFields.push(newField);
    }

    onChange(nextFields);
    if (onToggleScoringField && !isSystemMode) {
      onToggleScoringField(mapsToToUse, scoringMode === 'AUTO');
    }

    setShowDialog(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h4 className="text-sm font-bold text-[#191c1e]">
            {isSystemMode ? 'Thông tin sinh viên cần nộp (Hệ thống)' : 'Thông tin cần thu thập'}
          </h4>
          <p className="text-xs text-[#62656f]">
            {isSystemMode
              ? 'Tự động sinh từ loại tiêu chí. Bạn có thể đổi nhãn, hướng dẫn nhập, thứ tự hoặc thêm ô bổ sung.'
              : 'Định nghĩa các thông tin sinh viên phải nhập khi nộp minh chứng cho tiêu chí này.'}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={openAddDialog}
          className="h-9 border-[#395ca5]/50 text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]/60"
        >
          <Plus className="mr-1 size-3.5" /> Thêm ô thông tin
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-[#fcfdff] p-6 text-center text-xs text-[#747782]">
          Chưa có trường thông tin nào. Nhấn <strong>Thêm ô thông tin</strong> để bắt đầu.
        </div>
      ) : (
        <div className="space-y-2">
          {fields.map((field, index) => {
            const isProtected = protectedKeys.has(field.key);
            const isScored = Boolean(
              field.scoring || scoringMetricCodes.has(field.mapsTo ?? field.key),
            );
            const isManualScoring = field.scoring?.mode === 'MANUAL';

            return (
              <div
                key={field.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#e0e3e6] bg-white p-3 shadow-2xs transition hover:border-[#395ca5]/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#191c1e]">{field.label}</span>
                    {field.required ? (
                      <span className="rounded bg-[#ffdad6] px-1.5 py-0.5 text-[10px] font-semibold text-[#93000a]">
                        Bắt buộc
                      </span>
                    ) : null}
                    <span className="rounded bg-[#f2f4f7] px-2 py-0.5 text-[11px] font-medium text-[#434651]">
                      {FIELD_TYPE_LABELS[field.type]}
                    </span>
                    {isProtected ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#d9e2ff] px-2 py-0.5 text-[10px] font-bold text-[#001944]">
                        <Lock className="size-2.5" /> Bắt buộc hệ thống
                      </span>
                    ) : null}
                    {!isSystemMode && isScored ? (
                      isManualScoring ? (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          <Sparkles className="size-2.5" /> Chấm tay (tối đa {field.scoring?.maxScore ?? 5}đ)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded bg-[#d7f5e5] px-2 py-0.5 text-[10px] font-bold text-[#0b6b3e]">
                          <Sparkles className="size-2.5" /> Tính điểm tự động
                        </span>
                      )
                    ) : null}
                  </div>
                  {field.placeholder ? (
                    <p className="mt-0.5 truncate text-[11px] text-[#747782]">
                      Gợi ý nhập: {field.placeholder}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMove(index, 'up')}
                    aria-label="Di chuyển lên"
                    className="grid size-7 place-items-center rounded hover:bg-[#f2f4f7] disabled:opacity-30"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === fields.length - 1}
                    onClick={() => handleMove(index, 'down')}
                    aria-label="Di chuyển xuống"
                    className="grid size-7 place-items-center rounded hover:bg-[#f2f4f7] disabled:opacity-30"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditDialog(index)}
                    aria-label="Chỉnh sửa trường"
                    className="grid size-7 place-items-center rounded text-[#002b6b] hover:bg-[#e9efff]"
                  >
                    <Edit2 className="size-3.5" />
                  </button>
                  {!isProtected ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(index)}
                      aria-label="Xóa trường"
                      className="grid size-7 place-items-center rounded text-[#ba1a1a] hover:bg-[#ffdad6]"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Field Add/Edit Modal */}
      {showDialog && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
          onMouseDown={() => setShowDialog(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingIndex !== null ? 'Chỉnh sửa ô thông tin' : 'Thêm ô thông tin'}
            onMouseDown={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-[0_20px_60px_rgba(0,27,61,0.22)]"
          >
            <div className="flex items-center justify-between border-b border-[#e0e3e6] pb-3">
              <h3 className="text-base font-bold text-[#191c1e]">
                {editingIndex !== null ? 'Chỉnh sửa ô thông tin' : 'Thêm ô thông tin thu thập'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDialog(false)}
                className="grid size-8 place-items-center rounded-lg hover:bg-[#eceef1]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-4 pt-4">
              <div>
                <label className={labelClass}>
                  TÊN HIỂN THỊ (BẮT BUỘC) <span className="text-[#ba1a1a]">*</span>
                </label>
                <input
                  type="text"
                  value={fieldLabel}
                  onChange={(e) => setFieldLabel(e.target.value)}
                  placeholder="Ví dụ: Số giờ tham gia, Vai trò, Đơn vị tổ chức..."
                  className={fieldClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  KIỂU DỮ LIỆU {isEditingProtected ? '(Cố định bởi hệ thống)' : ''}
                </label>
                <select
                  value={fieldType}
                  disabled={isEditingProtected}
                  onChange={(e) => setFieldType(e.target.value as AttributeFieldType)}
                  className={fieldClass}
                >
                  <option value="text">Nội dung ngắn</option>
                  <option value="textarea">Nội dung dài</option>
                  <option value="number">Số</option>
                  <option value="date">Ngày tháng</option>
                  <option value="select">Chọn từ danh sách</option>
                </select>
              </div>

              {fieldType === 'select' && (
                <div>
                  <label className={labelClass}>
                    CÁC LỰA CHỌN (CÁCH NHAU BẰNG DẤU PHẨY) <span className="text-[#ba1a1a]">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={fieldOptionsText}
                    onChange={(e) => setFieldOptionsText(e.target.value)}
                    placeholder="Ví dụ: Thành viên, Trưởng nhóm, Phó nhóm"
                    className="w-full rounded-lg border border-[#c4c6d2] p-2.5 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                  />
                </div>
              )}

              <div>
                <label className={labelClass}>HƯỚNG DẪN NHẬP (PLACEHOLDER)</label>
                <input
                  type="text"
                  value={fieldPlaceholder}
                  onChange={(e) => setFieldPlaceholder(e.target.value)}
                  placeholder="Gợi ý hướng dẫn sinh viên điền thông tin"
                  className={fieldClass}
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#191c1e]">
                <input
                  type="checkbox"
                  checked={fieldRequired}
                  onChange={(e) => setFieldRequired(e.target.checked)}
                  className="size-4 rounded border-[#747782] text-[#002b6b] focus:ring-[#395ca5]"
                />
                Bắt buộc sinh viên phải điền
              </label>

              {/* Toggle Scoring (only for custom mode) */}
              {!isSystemMode && (
                <div className="rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-3.5 space-y-3">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={scoringMode !== 'NONE'}
                      onChange={(e) => {
                        if (!e.target.checked) {
                          setScoringMode('NONE');
                        } else {
                          setScoringMode(
                            fieldType === 'number' || fieldType === 'select' ? 'AUTO' : 'MANUAL',
                          );
                        }
                      }}
                      className="mt-0.5 size-4 rounded border-[#747782] text-[#002b6b] focus:ring-[#395ca5]"
                    />
                    <div>
                      <span className="block text-xs font-bold text-[#191c1e]">
                        Dùng trường này để chấm điểm
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#62656f]">
                        Trường này sẽ tham gia vào việc đánh giá và cho điểm hồ sơ sinh viên.
                      </span>
                    </div>
                  </label>

                  {scoringMode !== 'NONE' && (
                    <div className="mt-2 space-y-3 border-t border-[#e0e3e6] pt-3 pl-6">
                      <div className="flex flex-wrap gap-4">
                        {(fieldType === 'number' || fieldType === 'select') && (
                          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#191c1e]">
                            <input
                              type="radio"
                              name="scoringMode"
                              value="AUTO"
                              checked={scoringMode === 'AUTO'}
                              onChange={() => setScoringMode('AUTO')}
                              className="size-3.5 text-[#002b6b]"
                            />
                            Tự động theo quy tắc
                          </label>
                        )}
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#191c1e]">
                          <input
                            type="radio"
                            name="scoringMode"
                            value="MANUAL"
                            checked={scoringMode === 'MANUAL'}
                            onChange={() => setScoringMode('MANUAL')}
                            className="size-3.5 text-[#002b6b]"
                          />
                          Người duyệt tự chấm tay
                        </label>
                      </div>

                      {scoringMode === 'MANUAL' && (
                        <div className="space-y-2.5 rounded-md border border-amber-200 bg-amber-50/60 p-3">
                          <div>
                            <span className="mb-1 block text-[11px] font-bold text-amber-900">
                              Điểm tối đa người duyệt có thể cho
                            </span>
                            <input
                              type="number"
                              min="0.5"
                              step="0.5"
                              value={scoringMaxScore}
                              onChange={(e) => setScoringMaxScore(e.target.value)}
                              className={fieldClass}
                              placeholder="Ví dụ: 5"
                            />
                          </div>
                          <div>
                            <span className="mb-1 block text-[11px] font-bold text-amber-900">
                              Hướng dẫn chấm điểm cho người duyệt (Tùy chọn)
                            </span>
                            <input
                              type="text"
                              value={scoringGuidance}
                              onChange={(e) => setScoringGuidance(e.target.value)}
                              className={fieldClass}
                              placeholder="Ví dụ: Thẩm định bài báo, tối đa 5 điểm nếu là tác giả chính"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Number validation options */}
              {fieldType === 'number' && (
                <div className="rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-3 space-y-3">
                  <p className="text-xs font-bold text-[#434651]">Giới hạn dữ liệu số (Tùy chọn)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="mb-1 block text-[11px] text-[#62656f]">Giá trị tối thiểu (Min)</span>
                      <input
                        type="number"
                        value={valMin}
                        onChange={(e) => setValMin(e.target.value)}
                        className={fieldClass}
                        placeholder="Không giới hạn"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-[#62656f]">Giá trị tối đa (Max)</span>
                      <input
                        type="number"
                        value={valMax}
                        onChange={(e) => setValMax(e.target.value)}
                        className={fieldClass}
                        placeholder="Không giới hạn"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <span className="mb-1 block text-[11px] text-[#62656f]">Bước nhảy (Step)</span>
                      <input
                        type="number"
                        value={valStep}
                        onChange={(e) => setValStep(e.target.value)}
                        className={fieldClass}
                        placeholder="Ví dụ: 1 hoặc 0.1"
                      />
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 pt-4 text-xs font-medium text-[#191c1e]">
                      <input
                        type="checkbox"
                        checked={valInteger}
                        onChange={(e) => setValInteger(e.target.checked)}
                        className="size-4 rounded"
                      />
                      Số nguyên
                    </label>
                  </div>
                </div>
              )}

              {/* Text validation options */}
              {(fieldType === 'text' || fieldType === 'textarea') && (
                <div className="rounded-lg border border-[#e0e3e6] bg-[#f7f9fc] p-3 space-y-2">
                  <p className="text-xs font-bold text-[#434651]">Độ dài ký tự (Tùy chọn)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="mb-1 block text-[11px] text-[#62656f]">Độ dài tối thiểu</span>
                      <input
                        type="number"
                        value={valMinLength}
                        onChange={(e) => setValMinLength(e.target.value)}
                        className={fieldClass}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-[#62656f]">Độ dài tối đa</span>
                      <input
                        type="number"
                        value={valMaxLength}
                        onChange={(e) => setValMaxLength(e.target.value)}
                        className={fieldClass}
                        placeholder="255"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-[#e0e3e6] pt-4">
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)} className="h-9 px-3 text-xs">
                Hủy
              </Button>
              <Button type="button" onClick={handleSaveField} className="h-9 bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#1a428a]">
                {editingIndex !== null ? 'Lưu thay đổi' : 'Thêm trường'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

