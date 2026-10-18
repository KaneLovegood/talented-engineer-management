'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, ChevronDown, ChevronUp } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { CriterionScoringSummary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-summary';
import { reusableCriterionQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type { ReusableCriterionSummary } from '@/features/scoring/types/scoring.types';

export function ReusableCriterionCard({
  checked,
  criterion,
  onToggleSelect,
  selectionDisabled = false,
}: {
  checked: boolean;
  criterion: ReusableCriterionSummary;
  onToggleSelect: () => void;
  selectionDisabled?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  const detailQuery = useQuery(reusableCriterionQueryOptions(criterion.id, expanded));
  const groupsCount = criterion.scoring?.groups?.length ?? 0;

  return (
    <article
      className={`overflow-hidden rounded-xl border transition-all ${
        checked
          ? 'border-accent bg-accent-soft shadow-[0_2px_12px_rgba(57,92,165,0.1)]'
          : 'border-line-strong hover:border-fg-subtle bg-white'
      }`}
    >
      <div className="flex items-start gap-3.5 p-4">
        <input
          type="checkbox"
          checked={checked}
          disabled={selectionDisabled}
          onChange={onToggleSelect}
          aria-label={`Chọn tiêu chí ${criterion.name}`}
          className="accent-accent mt-1 size-4.5 shrink-0 cursor-pointer"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4
              onClick={selectionDisabled ? undefined : onToggleSelect}
              className="text-fg hover:text-accent cursor-pointer text-base font-bold"
            >
              {criterion.name}
            </h4>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-accent font-semibold">
                Điểm tối đa: {criterion.maxScore} điểm
              </span>
              <span className="text-fg-subtle">· Trọng số {criterion.weight}</span>
            </div>
          </div>

          {criterion.description ? (
            <p className="text-fg-subtle mt-1 text-[13px] leading-4">{criterion.description}</p>
          ) : null}

          <div className="border-line mt-3 rounded-lg border bg-white/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-accent inline-flex items-center gap-1.5 text-xs font-semibold">
                <BookOpenCheck aria-hidden="true" className="size-4" />
                {groupsCount > 0 ? `${groupsCount} nhóm quy tắc chấm` : 'Quy tắc chấm'}
              </span>
              <Button
                type="button"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((prev) => !prev);
                }}
                className="text-accent hover:bg-accent-soft h-7 px-2 text-xs"
              >
                {expanded ? (
                  <>
                    Thu gọn <ChevronUp className="ml-1 size-3.5" />
                  </>
                ) : (
                  <>
                    Chi tiết quy tắc <ChevronDown className="ml-1 size-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>

          {expanded ? (
            <div className="border-line mt-3 border-t pt-3">
              {detailQuery.isPending ? (
                <DetailSkeleton className="bg-bg" label="Đang tải chi tiết quy tắc" />
              ) : detailQuery.error ? (
                <p role="alert" className="bg-danger-soft text-danger rounded-lg p-2.5 text-xs">
                  {scoringErrorMessage(detailQuery.error)}
                </p>
              ) : detailQuery.data ? (
                <CriterionScoringSummary
                  inputSchema={detailQuery.data.inputSchema}
                  scoring={detailQuery.data.scoring}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
