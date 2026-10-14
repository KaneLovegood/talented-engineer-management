import { Check, RotateCcw, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';

import { useScoringGroupEditor } from './scoring-group/hooks/use-scoring-group-editor';
import { LinearEditor } from './scoring-group/ui/linear-editor';
import { MatrixEditor } from './scoring-group/ui/matrix-editor';
import { MethodPillOption } from './scoring-group/ui/method-pill-option';
import { ScoringGroupCollapsedCard } from './scoring-group/ui/scoring-group-collapsed-card';
import { TiersEditor } from './scoring-group/ui/tiers-editor';

export function CriterionScoringGroupEditor({
  allFields,
  field,
  group,
  onChange,
  onRemove,
  onDone,
  defaultCollapsed = false,
}: {
  allFields: AchievementAttributeField[];
  field: AchievementAttributeField;
  group: ScoringGroup;
  onChange: (group: ScoringGroup) => void;
  onRemove?: () => void;
  onDone?: () => void;
  defaultCollapsed?: boolean;
}) {
  const {
    availableSecondaryFields,
    collapsedSummary,
    handleMethodChange,
    handleReset,
    handleSaveRule,
    isCollapsed,
    isNumberField,
    setIsCollapsed,
  } = useScoringGroupEditor({ allFields, defaultCollapsed, field, group, onChange, onDone });

  // ---------------------------------------------------------------------------
  // COLLAPSED VIEW: Compact summary card with "Chỉnh sửa" button
  // ---------------------------------------------------------------------------
  if (isCollapsed) {
    return (
      <ScoringGroupCollapsedCard
        group={group}
        summary={collapsedSummary}
        onExpand={() => setIsCollapsed(false)}
        onRemove={onRemove}
      />
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 text-xs text-slate-800 transition sm:p-5">
      {/* Header: Method segmented control & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/60 pb-3">
        {/* Method Segmented Selector */}
        <div
          role="radiogroup"
          aria-label="Phương thức chấm điểm"
          className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs"
        >
          <MethodPillOption
            active={group.method === 'TIERS'}
            label="Mức điểm cố định"
            method="TIERS"
            onClick={() => handleMethodChange('TIERS')}
          />
          {isNumberField && (
            <MethodPillOption
              active={group.method === 'LINEAR'}
              label="Mức điểm tăng/giảm"
              method="LINEAR"
              onClick={() => handleMethodChange('LINEAR')}
            />
          )}
          <MethodPillOption
            active={group.method === 'MATRIX'}
            label="Bảng tra 2 điều kiện"
            method="MATRIX"
            onClick={() => handleMethodChange('MATRIX')}
          />
        </div>

        {/* Right side actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            title="Đặt lại quy tắc về mặc định"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
          >
            <RotateCcw className="size-3" />
            <span>Đặt lại</span>
          </button>

          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              title="Xóa quy tắc tính điểm"
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 transition hover:text-rose-700"
            >
              <Trash2 className="size-3" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      </div>

      {/* Body per method */}
      <div>
        {group.method === 'TIERS' && (
          <TiersEditor
            field={field}
            tiers={group.tiers ?? []}
            onChange={(tiers) => onChange({ ...group, tiers })}
          />
        )}

        {group.method === 'LINEAR' && isNumberField && (
          <LinearEditor
            field={field}
            linear={
              group.linear ?? {
                threshold: 0,
                baseScore: 1,
                unitSize: 1,
                pointsPerUnit: 1,
              }
            }
            onChange={(linear) => onChange({ ...group, linear })}
          />
        )}

        {group.method === 'MATRIX' && (
          <MatrixEditor
            primaryField={field}
            secondaryFieldKey={group.secondaryFieldKey ?? null}
            availableSecondaryFields={availableSecondaryFields}
            matrix={group.matrix ?? []}
            onChange={(secondaryFieldKey, matrix) =>
              onChange({ ...group, secondaryFieldKey, matrix })
            }
          />
        )}
      </div>

      <div className="flex justify-end border-t border-slate-200/60 pt-3">
        <Button
          type="button"
          size="sm"
          onClick={handleSaveRule}
          className="bg-accent hover:bg-accent-strong h-8 gap-1.5 rounded-lg px-4 text-xs font-semibold text-white shadow-xs transition active:scale-98"
        >
          <Check className="size-3.5" />
          <span>Lưu</span>
        </Button>
      </div>
    </div>
  );
}
