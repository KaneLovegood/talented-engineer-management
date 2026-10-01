'use client';

import { Plus, Settings2 } from 'lucide-react';
import React from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { CriterionScoringGroupEditor } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-group-editor';
import type { ScoringGroup, ScoringMethod } from '@/features/scoring/types/scoring.types';
import { appendOtherTierIfNeeded } from '@/features/scoring/utils/criterion-scoring';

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
          ? appendOtherTierIfNeeded(
              field.options.map((opt) => ({ optionValue: opt, score: 0 })),
              field,
              (optionValue) => ({ optionValue, score: 0 }),
            )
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Settings2 className="size-4 text-slate-400" />
          <span>Chưa thiết lập quy tắc tính điểm tự động.</span>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddScoring}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 active:scale-98"
        >
          <Plus className="size-3.5" />
          <span>Thiết lập quy tắc tính điểm</span>
        </button>
      </div>
    );
  }

  return (
    <div className="pt-1">
      <CriterionScoringGroupEditor
        field={field}
        group={group}
        allFields={allFields}
        onChange={onUpdateGroup}
        onRemove={onRemoveGroup}
      />
    </div>
  );
}
