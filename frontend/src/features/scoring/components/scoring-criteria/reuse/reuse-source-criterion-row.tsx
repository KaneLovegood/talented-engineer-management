'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, ExternalLink } from 'lucide-react';
import { useState } from 'react';

import { DetailSkeleton } from '@/components/ui/skeleton';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { CriterionScoringSummary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-summary';
import { reusableCriterionQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type { ReusableCriterionSummary } from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewFromCriterion } from '@/features/scoring/utils/criterion-preview';
import { cn } from '@/lib/utils';

export function ReuseSourceCriterionRow({
  checked,
  criterion,
  disabled,
  onToggle,
}: {
  checked: boolean;
  criterion: ReusableCriterionSummary;
  disabled: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailQuery = useQuery(reusableCriterionQueryOptions(criterion.id, expanded));

  return (
    <div className="border-line/50 border-b last:border-b-0">
      <div
        className={cn(
          'flex items-center gap-2.5 px-3 py-2.5 transition-colors',
          checked ? 'bg-drive-blue-container/25' : 'hover:bg-surface-2/60',
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
          aria-label={`Chọn tiêu chí ${criterion.name}`}
          className="accent-drive-blue size-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={onToggle}
          title={criterion.name}
          className={cn(
            'min-w-0 flex-1 cursor-pointer truncate text-left text-[13px] transition-colors disabled:cursor-default',
            checked ? 'text-fg font-semibold' : 'text-fg hover:text-drive-blue font-medium',
          )}
        >
          {criterion.name}
        </button>
        <span className="text-drive-blue shrink-0 text-xs font-bold whitespace-nowrap tabular-nums">
          {criterion.maxScore} đ
        </span>
        <span className="text-fg-subtle w-7 shrink-0 text-right text-[11px] whitespace-nowrap tabular-nums">
          ×{criterion.weight}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Thu gọn quy tắc' : 'Xem chi tiết quy tắc'}
          title={expanded ? 'Thu gọn quy tắc' : 'Xem quy tắc tính điểm'}
          className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-drive-blue/40 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
        >
          {expanded ? (
            <ChevronDown className="size-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded ? (
        <div className="bg-surface-2/45 border-line/45 border-t px-4 py-3 pl-9">
          {detailQuery.isPending ? (
            <DetailSkeleton className="bg-drive-surface" label="Đang tải quy tắc..." />
          ) : detailQuery.error ? (
            <p role="alert" className="bg-danger-soft text-danger rounded-lg p-2.5 text-xs">
              {scoringErrorMessage(detailQuery.error)}
            </p>
          ) : detailQuery.data ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                {criterion.description ? (
                  <p className="text-fg-muted min-w-0 flex-1 text-xs leading-relaxed">
                    {criterion.description}
                  </p>
                ) : (
                  <span className="flex-1" />
                )}
                <button
                  type="button"
                  onClick={() => openCriterionPreviewFromCriterion(detailQuery.data)}
                  title="Mở biểu mẫu tiêu chí ở tab trình duyệt mới"
                  className="border-line/80 bg-drive-surface text-drive-blue hover:bg-drive-blue-container/40 focus-visible:ring-drive-blue/40 inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2"
                >
                  <span>Xem biểu mẫu</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                </button>
              </div>
              <CriterionScoringSummary
                inputSchema={detailQuery.data.inputSchema}
                scoring={detailQuery.data.scoring}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
