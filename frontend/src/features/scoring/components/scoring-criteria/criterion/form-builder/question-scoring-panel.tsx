'use client';

import { Plus, Settings2, Trash2 } from 'lucide-react';
import React from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { CriterionScoringGroupEditor } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-group-editor';
import type { ScoringGroup, ScoringMethod } from '@/features/scoring/types/scoring.types';

export interface QuestionScoringPanelProps {
  field: AchievementAttributeField;
  allFields: AchievementAttributeField[];
  group: ScoringGroup | undefined;
  onUpdateGroup: (group: ScoringGroup) => void;
  onRemoveGroup: () => void;
  disabled?: boolean;
}

export function QuestionScoringPanel({
  allFields,
  disabled = false,
  field,
  group,
  onRemoveGroup,
  onUpdateGroup,
}: QuestionScoringPanelProps) {
  const isScorable = field.type === 'number' || field.type === 'select';

  if (!isScorable) {
    return (
      <div className="border-line rounded-lg border bg-slate-50/70 p-3 text-xs text-slate-500">
        Kiểu dữ liệu <span className="font-medium text-slate-900">{field.type}</span> chỉ dùng để
        thu thập thông tin, không tham gia tính điểm tự động.
      </div>
    );
  }

  const handleAddScoring = () => {
    const defaultMethod: ScoringMethod = field.type === 'number' ? 'LINEAR' : 'TIERS';
    const newGroup: ScoringGroup = {
      id: `grp_${field.key}_${Date.now().toString(36)}`,
      fieldKey: field.key,
      method: defaultMethod,
      tiers:
        field.type === 'select' && field.options?.length
          ? field.options.map((opt) => ({ optionValue: opt, score: 0 }))
          : field.type === 'number'
            ? [{ min: 0, minInclusive: true, score: 0 }]
            : [],
      linear:
        field.type === 'number'
          ? {
              threshold: 0,
              baseScore: 0,
              unitSize: 1,
              pointsPerUnit: 1,
            }
          : null,
    };
    onUpdateGroup(newGroup);
  };

  if (!group) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50/50 p-3.5">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Settings2 className="size-4 text-slate-400" />
          <span>Chưa gắn quy tắc tính điểm cho câu hỏi này.</span>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddScoring}
          className="bg-accent hover:bg-accent-strong flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition active:scale-98"
        >
          <Plus className="size-3.5" />
          <span>Thiết lập quy tắc tính điểm</span>
        </button>
      </div>
    );
  }

  return (
    <div className="border-line space-y-3 rounded-xl border bg-slate-50/40 p-4">
      <div className="border-line flex items-center justify-between border-b pb-2.5">
        <div className="flex items-center gap-2">
          <Settings2 className="text-accent size-4" />
          <span className="text-xs font-semibold text-slate-900">
            Quy tắc chấm điểm cho câu hỏi này
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            Đang hoạt động
          </span>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onRemoveGroup}
          title="Xóa quy tắc tính điểm của câu hỏi này"
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 className="size-3.5" />
          <span>Xóa quy tắc</span>
        </button>
      </div>

      <div className="mt-2">
        <CriterionScoringGroupEditor
          field={field}
          group={group}
          allFields={allFields}
          onChange={onUpdateGroup}
          onRemove={onRemoveGroup}
        />
      </div>
    </div>
  );
}
