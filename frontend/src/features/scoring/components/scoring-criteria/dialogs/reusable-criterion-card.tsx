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
}: {
  checked: boolean;
  criterion: ReusableCriterionSummary;
  onToggleSelect: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const detailQuery = useQuery(reusableCriterionQueryOptions(criterion.id, expanded));
  const groupsCount = criterion.scoring?.groups?.length ?? 0;

  return (
    <article
      className={`overflow-hidden rounded-xl border transition-all ${
        checked
          ? 'border-[#395ca5] bg-[#f4f7ff] shadow-[0_2px_12px_rgba(57,92,165,0.1)]'
          : 'border-[#c4c6d2] bg-white hover:border-[#8c909b]'
      }`}
    >
      <div className="flex items-start gap-3.5 p-4">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggleSelect}
          aria-label={`Chọn tiêu chí ${criterion.name}`}
          className="mt-1 size-4.5 shrink-0 cursor-pointer accent-[#002b6b]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4
              onClick={onToggleSelect}
              className="cursor-pointer text-base font-bold text-[#191c1e] hover:text-[#002b6b]"
            >
              {criterion.name}
            </h4>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[#002b6b]">
                Điểm tối đa: {criterion.maxScore} điểm
              </span>
              <span className="text-[#747782]">· Trọng số {criterion.weight}</span>
            </div>
          </div>

          {criterion.description ? (
            <p className="mt-1 text-[13px] leading-4 text-[#5d5f68]">{criterion.description}</p>
          ) : null}

          <div className="mt-3 rounded-lg border border-[#e0e3e6] bg-white/80 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#395ca5]">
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
                className="h-7 px-2 text-xs text-[#002b6b] hover:bg-[#e9efff]"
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
            <div className="mt-3 border-t border-[#e0e3e6] pt-3">
              {detailQuery.isPending ? (
                <DetailSkeleton className="bg-[#f7f9fc]" label="Đang tải chi tiết quy tắc" />
              ) : detailQuery.error ? (
                <p role="alert" className="rounded-lg bg-[#ffdad6] p-2.5 text-xs text-[#93000a]">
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
