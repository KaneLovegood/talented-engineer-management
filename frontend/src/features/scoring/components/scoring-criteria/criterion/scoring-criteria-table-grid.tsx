'use client';

import { ClipboardList } from 'lucide-react';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { CriterionRowActions } from './criterion-row-actions';

interface ScoringCriteriaTableGridProps {
  criteria: EvaluationCriterion[];
  isBusy?: boolean;
  isEditable?: boolean;
  onComment?: (criterion: EvaluationCriterion) => void;
  onDelete?: (criterionId: string) => void;
  onDetail?: (criterion: EvaluationCriterion) => void;
  onEdit: (criterion: EvaluationCriterion) => void;
  onPreview?: (criterion: EvaluationCriterion) => void;
  viewMode: ViewMode;
}

export function ScoringCriteriaTableGrid({
  criteria,
  isBusy = false,
  isEditable = true,
  onComment,
  onDelete,
  onDetail,
  onEdit,
  onPreview,
  viewMode,
}: ScoringCriteriaTableGridProps) {
  const handleRowActivate = (criterion: EvaluationCriterion) => {
    if (isEditable) {
      onEdit(criterion);
    } else if (onDetail) {
      onDetail(criterion);
    } else {
      onEdit(criterion);
    }
  };

  return (
    <div className={viewMode === 'list' ? 'sm:hidden' : ''}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {criteria.map((criterion) => {
          const isMandatory = Boolean(criterion.isMandatory);
          const evidenceLabel = criterion.allowMultipleEvidence ? 'Nhiều tệp' : '1 tệp';

          return (
            <div
              key={`grid-${criterion.id}`}
              id={`criterion-card-${criterion.id}`}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                handleRowActivate(criterion);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  const target = event.target as HTMLElement;
                  if (
                    target.closest(
                      'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                    )
                  ) {
                    return;
                  }
                  handleRowActivate(criterion);
                }
              }}
              className="group bg-drive-card hover:bg-drive-card-hover flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 select-none hover:shadow-xs dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <ClipboardList className="size-5" aria-hidden="true" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-neutral-400">
                      {criterion.maxScore} đ • ×{criterion.weight ?? 1}
                    </span>
                  </div>

                  <div className="-mr-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <CriterionRowActions
                      criterion={criterion}
                      isBusy={isBusy}
                      isEditable={isEditable}
                      onComment={onComment}
                      onDelete={onDelete}
                      onDetail={onDetail}
                      onEdit={onEdit}
                      onPreview={onPreview}
                      showQuickActions={false}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <h3
                    title={criterion.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {criterion.name}
                  </h3>
                  <p
                    title={criterion.description || undefined}
                    className="mt-1 truncate text-xs text-slate-500 dark:text-neutral-400"
                  >
                    {criterion.description || 'Chưa có mô tả tiêu chí'}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-neutral-400">
                  <span
                    className={`size-1.5 rounded-full ${
                      isMandatory ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                  {isMandatory ? 'Bắt buộc' : 'Không bắt buộc'}
                </span>
                <span className="text-slate-500 dark:text-neutral-400">{evidenceLabel}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
