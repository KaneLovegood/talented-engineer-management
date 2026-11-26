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
    <div className="border-line/70 bg-surface-2/40 text-fg space-y-3.5 rounded-xl border p-3 text-xs transition sm:space-y-4 sm:p-5">
      {/* Header: Title + Actions & Method segmented control */}
      <div className="border-line/60 space-y-3 border-b pb-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h4 className="text-fg text-sm font-bold tracking-tight sm:text-[15px]">
              Cấu hình tính điểm
            </h4>
            <p className="text-fg-muted mt-0.5 text-xs leading-snug">
              Thiết lập cách quy đổi câu trả lời của câu hỏi này thành điểm tự động.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2.5 sm:pt-0.5">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Đặt lại quy tắc về mặc định"
              title="Đặt lại quy tắc về mặc định"
              className="inline-flex size-8 cursor-pointer items-center justify-center gap-1 rounded-full text-xs font-medium text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 sm:h-auto sm:w-auto sm:rounded-none sm:hover:bg-transparent"
            >
              <RotateCcw className="size-3.5 sm:size-3" aria-hidden="true" />
              <span className="hidden sm:inline">Đặt lại</span>
            </button>

            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label="Xóa quy tắc tính điểm"
                title="Xóa quy tắc tính điểm"
                className="inline-flex size-8 cursor-pointer items-center justify-center gap-1 rounded-full text-xs font-medium text-rose-500 transition hover:bg-rose-50 hover:text-rose-700 sm:h-auto sm:w-auto sm:rounded-none sm:hover:bg-transparent"
              >
                <Trash2 className="size-3.5 sm:size-3" aria-hidden="true" />
                <span className="hidden sm:inline">Xóa</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Method Dropdown */}
        <div className="sm:hidden">
          <select
            value={group.method}
            onChange={(e) => handleMethodChange(e.target.value as ScoringGroup['method'])}
            aria-label="Phương thức chấm điểm"
            className="border-line/80 bg-surface text-fg focus:border-accent h-9 w-full cursor-pointer rounded-lg border px-3 text-xs font-semibold outline-none"
          >
            <option value="TIERS">Mức điểm cố định</option>
            {isNumberField && <option value="LINEAR">Mức điểm tăng/giảm</option>}
            <option value="MATRIX">Bảng tra 2 điều kiện</option>
          </select>
        </div>

        {/* Desktop Method Segmented Selector */}
        <div
          role="radiogroup"
          aria-label="Phương thức chấm điểm"
          className="border-line/80 bg-surface hidden rounded-lg border p-0.5 text-xs sm:inline-flex"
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
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          onClick={handleSaveRule}
          className="h-8.5 px-5"
        >
          <Check className="size-3.5" aria-hidden="true" />
          <span>Lưu</span>
        </Button>
      </div>
    </div>
  );
}
