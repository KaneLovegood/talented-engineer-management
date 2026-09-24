'use client';

import { Copy, GripVertical, HelpCircle, Settings2, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type {
  AchievementAttributeField,
  AttributeFieldType,
} from '@/features/achievements/types/achievement.types';
import type {
  CriterionQuestionBlock,
  QuestionControl,
  ScoringGroup,
} from '@/features/scoring/types/scoring.types';

import { QuestionOptionsEditor } from './question-options-editor';
import { QuestionScoringPanel } from './question-scoring-panel';
import { QuestionTypePicker } from './question-type-picker';

export interface QuestionCardProps {
  block: CriterionQuestionBlock;
  field: AchievementAttributeField;
  allFields: AchievementAttributeField[];
  scoringGroup: ScoringGroup | undefined;
  isActive: boolean;
  onSelect: () => void;
  onUpdateField: (updatedField: AchievementAttributeField) => void;
  onUpdateBlock: (updatedBlock: CriterionQuestionBlock) => void;
  onUpdateScoringGroup: (group: ScoringGroup) => void;
  onRemoveScoringGroup: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

export function QuestionCard({
  allFields,
  block,
  field,
  isActive,
  onDelete,
  onDragOver,
  onDragStart,
  onDrop,
  onDuplicate,
  onRemoveScoringGroup,
  onSelect,
  onUpdateBlock,
  onUpdateField,
  onUpdateScoringGroup,
  scoringGroup,
}: QuestionCardProps) {
  const [showScoringPanel, setShowScoringPanel] = useState(Boolean(scoringGroup));
  const [showValidationSettings, setShowValidationSettings] = useState(false);
  const [pendingTypeChange, setPendingTypeChange] = useState<{
    type: AttributeFieldType;
    control: QuestionControl;
  } | null>(null);

  const control = block.control ?? (field.type === 'select' ? 'radio' : 'default');

  const applyTypeChange = (newType: AttributeFieldType, newControl: QuestionControl) => {
    let options: string[] | undefined;
    if (newType === 'select') {
      options =
        field.options && field.options.length > 0 ? field.options : ['Lựa chọn 1', 'Lựa chọn 2'];
    }

    const updatedField: AchievementAttributeField = {
      ...field,
      type: newType,
      options,
    };

    const updatedBlock: CriterionQuestionBlock = {
      ...block,
      control: newControl,
    };

    onUpdateField(updatedField);
    onUpdateBlock(updatedBlock);
  };

  const handleTypeChange = (newType: AttributeFieldType, newControl: QuestionControl) => {
    if (field.type === newType && control === newControl) {
      return;
    }

    // Check if moving away from scorable type with active rules
    const isCurrentlyScorable = field.type === 'number' || field.type === 'select';
    const isNewTypeScorable = newType === 'number' || newType === 'select';

    if (isCurrentlyScorable && !isNewTypeScorable && scoringGroup) {
      setPendingTypeChange({ type: newType, control: newControl });
      return;
    }

    applyTypeChange(newType, newControl);
  };

  const handleConfirmTypeChange = () => {
    if (!pendingTypeChange) {
      return;
    }
    onRemoveScoringGroup();
    applyTypeChange(pendingTypeChange.type, pendingTypeChange.control);
    setPendingTypeChange(null);
  };

  const handleOptionsChange = (newOptions: string[]) => {
    onUpdateField({
      ...field,
      options: newOptions,
    });

    // If scoring group has tiers by optionValue, sync options
    if (scoringGroup?.method === 'TIERS' && scoringGroup.tiers) {
      const allowed = new Set(newOptions);
      const cleanedTiers = scoringGroup.tiers.filter(
        (t) => !t.optionValue || allowed.has(t.optionValue),
      );
      onUpdateScoringGroup({
        ...scoringGroup,
        tiers: cleanedTiers,
      });
    }
  };

  const getScoringSummaryText = (): string | null => {
    if (!scoringGroup) {
      return null;
    }
    if (scoringGroup.method === 'LINEAR') {
      return `Tuyến tính · từ ${scoringGroup.linear?.threshold ?? 0}, +${scoringGroup.linear?.pointsPerUnit ?? 0}đ/${scoringGroup.linear?.unitSize ?? 1}`;
    }
    if (scoringGroup.method === 'TIERS') {
      return `Bậc thang · ${scoringGroup.tiers?.length ?? 0} mức`;
    }
    if (scoringGroup.method === 'MATRIX') {
      return `Ma trận 2 chiều · kết hợp với '${scoringGroup.secondaryFieldKey ?? ''}'`;
    }
    return 'Quy tắc chấm điểm';
  };

  const scoringSummary = getScoringSummaryText();

  return (
    <div
      role="region"
      aria-label={`Câu hỏi: ${field.label || 'Chưa đặt tên'}`}
      onClick={onSelect}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      draggable
      className={`group relative rounded-xl border bg-white p-5 transition-all duration-200 sm:p-6 ${
        isActive
          ? 'border-accent ring-accent/15 shadow-md ring-2'
          : 'border-line hover:border-slate-300 hover:shadow-2xs'
      }`}
    >
      {/* Drag handle at top */}
      <div className="mb-2 flex items-center justify-center">
        <div
          title="Kéo để thay đổi thứ tự"
          className="group-hover:text-accent flex cursor-grab items-center justify-center text-slate-400 transition active:cursor-grabbing"
        >
          <GripVertical className="size-4 rotate-90" />
        </div>
      </div>

      {isActive ? (
        /* Active Editor Mode */
        <div className="space-y-4">
          {/* Row 1: Question Title & Type Picker */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex-1">
              <input
                type="text"
                value={field.label}
                onChange={(e) => onUpdateField({ ...field, label: e.target.value })}
                placeholder="Nhập nội dung câu hỏi..."
                className="border-line focus:border-accent w-full border-b bg-transparent pb-1 text-base font-semibold text-slate-900 transition outline-none placeholder:text-slate-400"
              />
            </div>
            <div className="shrink-0">
              <QuestionTypePicker
                currentType={field.type}
                currentControl={control}
                onChange={handleTypeChange}
              />
            </div>
          </div>

          {/* Description / Instructions */}
          <div>
            <input
              type="text"
              value={block.description ?? ''}
              onChange={(e) => onUpdateBlock({ ...block, description: e.target.value })}
              placeholder="Thêm gợi ý hoặc hướng dẫn cho câu hỏi này..."
              className="hover:border-line focus:border-accent w-full border-b border-transparent bg-transparent py-1 text-xs text-slate-600 transition outline-none placeholder:text-slate-400 focus:text-slate-900"
            />
          </div>

          {/* Options Editor (for select types) */}
          {field.type === 'select' && (
            <div className="pt-1">
              <QuestionOptionsEditor
                options={field.options ?? []}
                control={control}
                onChangeOptions={handleOptionsChange}
              />
            </div>
          )}

          {/* Simple input preview for non-select types */}
          {field.type !== 'select' && (
            <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-3 text-xs text-slate-500">
              {field.type === 'number' && 'Sinh viên sẽ nhập giá trị dạng số.'}
              {field.type === 'text' && 'Sinh viên sẽ nhập câu trả lời văn bản ngắn.'}
              {field.type === 'textarea' && 'Sinh viên sẽ nhập đoạn văn bản dài.'}
              {field.type === 'date' && 'Sinh viên sẽ chọn ngày từ lịch (dd/mm/yyyy).'}
            </div>
          )}

          {/* Validation Limits Toggle / Panel */}
          {field.type === 'number' && (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setShowValidationSettings(!showValidationSettings)}
                className="hover:text-accent flex items-center gap-1.5 text-xs text-slate-500 transition"
              >
                <HelpCircle className="size-3.5" />
                <span>
                  {showValidationSettings ? 'Ẩn giới hạn min/max' : 'Cấu hình giới hạn min / max'}
                </span>
              </button>

              {showValidationSettings && (
                <div className="border-line grid grid-cols-2 gap-3 rounded-lg border bg-slate-50/50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <label className="text-[10px] text-slate-500 uppercase">Tối thiểu</label>
                    <input
                      type="number"
                      value={field.validation?.min ?? ''}
                      onChange={(e) =>
                        onUpdateField({
                          ...field,
                          validation: {
                            ...field.validation,
                            min: e.target.value ? Number(e.target.value) : undefined,
                          },
                        })
                      }
                      placeholder="0"
                      className="border-line focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded border bg-white px-2 text-xs text-slate-900 outline-none focus:ring-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 uppercase">Tối đa</label>
                    <input
                      type="number"
                      value={field.validation?.max ?? ''}
                      onChange={(e) =>
                        onUpdateField({
                          ...field,
                          validation: {
                            ...field.validation,
                            max: e.target.value ? Number(e.target.value) : undefined,
                          },
                        })
                      }
                      placeholder="4"
                      className="border-line focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded border bg-white px-2 text-xs text-slate-900 outline-none focus:ring-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 uppercase">Bước nhảy</label>
                    <input
                      type="number"
                      step="any"
                      value={field.validation?.step ?? ''}
                      onChange={(e) =>
                        onUpdateField({
                          ...field,
                          validation: {
                            ...field.validation,
                            step: e.target.value ? Number(e.target.value) : undefined,
                          },
                        })
                      }
                      placeholder="0.01"
                      className="border-line focus:border-accent focus:ring-accent/20 mt-1 h-8 w-full rounded border bg-white px-2 text-xs text-slate-900 outline-none focus:ring-1"
                    />
                  </div>
                  <div className="flex items-center pt-4">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-800">
                      <input
                        type="checkbox"
                        checked={Boolean(field.validation?.integer)}
                        onChange={(e) =>
                          onUpdateField({
                            ...field,
                            validation: {
                              ...field.validation,
                              integer: e.target.checked,
                            },
                          })
                        }
                        className="accent-accent size-3.5"
                      />
                      <span>Số nguyên</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Scoring Rules Section */}
          <div className="border-line border-t pt-3">
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowScoringPanel(!showScoringPanel)}
                className="hover:text-accent flex items-center gap-2 text-xs font-semibold text-slate-800 transition"
              >
                <Settings2 className="text-accent size-4" />
                <span>Quy tắc chấm điểm</span>
                {scoringSummary && (
                  <span className="bg-accent-soft/40 border-accent/20 text-accent rounded-full border px-2 py-0.5 text-[10px] font-semibold">
                    {scoringSummary}
                  </span>
                )}
              </button>
            </div>

            {showScoringPanel && (
              <QuestionScoringPanel
                field={field}
                allFields={allFields}
                group={scoringGroup}
                onUpdateGroup={onUpdateScoringGroup}
                onRemoveGroup={onRemoveScoringGroup}
              />
            )}
          </div>

          {/* Bottom Action Controls */}
          <div className="border-line flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDuplicate}
                title="Tạo bản sao câu hỏi này"
                className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <Copy className="size-3.5" />
                <span>Sao chép</span>
              </button>
              <button
                type="button"
                onClick={onDelete}
                title="Xóa câu hỏi này"
                className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="size-3.5" />
                <span>Xóa</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="bg-line h-4 w-px" />
              <label className="flex cursor-pointer items-center gap-2 select-none">
                <span className="text-xs font-medium text-slate-800">Bắt buộc</span>
                <input
                  type="checkbox"
                  checked={Boolean(field.required)}
                  onChange={(e) => onUpdateField({ ...field, required: e.target.checked })}
                  className="accent-accent size-4"
                />
              </label>
            </div>
          </div>
        </div>
      ) : (
        /* Inactive Compact Preview Mode */
        <div className="cursor-pointer space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                {field.label || 'Câu hỏi chưa đặt tên'}
                {field.required && <span className="ml-1 text-red-600">*</span>}
              </h4>
              {block.description && (
                <p className="mt-0.5 text-xs whitespace-pre-line text-slate-500">
                  {block.description}
                </p>
              )}
            </div>
            {scoringSummary && (
              <span className="bg-accent-soft/40 border-accent/20 text-accent shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold">
                {scoringSummary}
              </span>
            )}
          </div>

          {/* Minimal Mock Preview */}
          <div className="pt-1">
            {field.type === 'select' && control === 'radio' && (
              <div className="space-y-1.5">
                {(field.options?.slice(0, 3) ?? ['Lựa chọn 1', 'Lựa chọn 2']).map((opt, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-600">
                    <div className="size-3 rounded-full border border-slate-300" />
                    <span>{opt}</span>
                  </div>
                ))}
                {(field.options?.length ?? 0) > 3 && (
                  <p className="text-[10px] text-slate-500">
                    + {field.options ? field.options.length - 3 : 0} lựa chọn khác
                  </p>
                )}
              </div>
            )}
            {field.type === 'select' && control === 'scale' && (
              <div className="flex flex-wrap gap-1.5">
                {(field.options ?? ['1', '2', '3', '4', '5']).map((opt, i) => (
                  <div
                    key={i}
                    className="border-line flex size-7 items-center justify-center rounded border bg-slate-50 text-[11px] font-medium text-slate-700"
                  >
                    {opt}
                  </div>
                ))}
              </div>
            )}
            {field.type === 'select' && control === 'dropdown' && (
              <div className="border-line flex h-8 max-w-xs items-center justify-between rounded border bg-slate-50 px-2.5 text-xs text-slate-600">
                <span>Chọn một mục...</span>
                <span className="text-[10px]">▼</span>
              </div>
            )}
            {field.type === 'number' && (
              <div className="border-line flex h-8 max-w-xs items-center rounded border bg-slate-50 px-2.5 text-xs text-slate-600">
                Nhập số...
              </div>
            )}
            {field.type === 'text' && <div className="bg-line h-0.5 w-48" />}
            {field.type === 'textarea' && (
              <div className="border-line h-10 w-full max-w-sm rounded border bg-slate-50 p-2 text-xs text-slate-600">
                Văn bản đoạn văn...
              </div>
            )}
            {field.type === 'date' && (
              <div className="border-line flex h-8 max-w-xs items-center rounded border bg-slate-50 px-2.5 text-xs text-slate-600">
                dd/mm/yyyy
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal for destructive type change */}
      <ConfirmationModal
        isOpen={Boolean(pendingTypeChange)}
        onClose={() => setPendingTypeChange(null)}
        onConfirm={handleConfirmTypeChange}
        variant="warning"
        title="Thay đổi kiểu câu hỏi"
        description={`Kiểu '${pendingTypeChange?.type}' không hỗ trợ quy tắc tính điểm. Nếu tiếp tục, quy tắc chấm điểm hiện tại của câu hỏi này sẽ bị xóa. Bạn có chắc chắn muốn đổi không?`}
        confirmText="Xác nhận đổi"
        cancelText="Hủy bỏ"
      />
    </div>
  );
}
