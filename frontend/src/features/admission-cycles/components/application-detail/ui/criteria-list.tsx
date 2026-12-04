'use client';

import { ArrowUpRight, Check, ChevronRight, ListChecks } from 'lucide-react';
import { useState } from 'react';

import { DriveList, DriveListHeader, DriveListRow } from '@/components/ui/drive-list';
import { IconTile } from '@/components/ui/drive-surface';
import { EmptyState } from '@/components/ui/empty-state';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { usePersistentViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import {
  isDoneItem,
  reviewStatusClass,
  reviewStatusDotClass,
  reviewStatusNames,
} from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { cn } from '@/lib/utils';

export interface SubmittedCriterionListItem {
  criterion: {
    code: string;
    id?: string;
    isMandatory?: boolean;
    maxScore?: number;
    name: string;
  };
  matchedAch?: {
    isResubmitted?: boolean;
  } | null;
  rawScore?: number;
  reviewStatus: string;
  score: number;
  title?: string;
}

interface CriteriaListProps {
  onSelectCriterion: (code: string) => void;
  selectedCode?: string | null;
  submittedCount: number;
  submittedCriteria: SubmittedCriterionListItem[];
}

function resolveDisplayScore(item: SubmittedCriterionListItem): {
  label: string;
  muted: boolean;
  strikethrough: boolean;
  tooltip?: string;
} {
  if (item.reviewStatus === 'APPROVED') {
    return { label: `${Number(item.score).toFixed(2)}đ`, muted: false, strikethrough: false };
  }
  if (item.reviewStatus === 'NEEDS_SUPPLEMENT') {
    return {
      label: `${Number(item.rawScore ?? item.score ?? 0).toFixed(2)}đ`,
      muted: true,
      strikethrough: true,
      tooltip:
        'Điểm tạm trừ khi chờ bổ sung. Điểm sẽ được cộng lại khi sinh viên nộp lại và được duyệt đạt.',
    };
  }
  if (item.reviewStatus === 'PENDING') {
    return {
      label: `${Number(item.rawScore ?? item.score ?? 0).toFixed(2)}đ`,
      muted: true,
      strikethrough: false,
    };
  }
  return { label: '0.00đ', muted: true, strikethrough: false };
}

function CriterionScoreDisplay({ item }: { item: SubmittedCriterionListItem }) {
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const score = resolveDisplayScore(item);

  if (!score.strikethrough || !score.tooltip) {
    return (
      <>
        <span className="sr-only">Điểm: </span>
        {score.label}
      </>
    );
  }

  return (
    <Tooltip open={tooltipOpen} onOpenChange={setTooltipOpen}>
      <TooltipTrigger
        delay={150}
        render={
          <span
            role="button"
            tabIndex={0}
            aria-label={`Điểm: ${score.label}. ${score.tooltip}`}
            onClick={(event) => {
              event.stopPropagation();
              setTooltipOpen((prev) => !prev);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                setTooltipOpen((prev) => !prev);
              }
            }}
            className="cursor-help line-through decoration-slate-400/80 outline-none focus-visible:underline"
          >
            <span className="sr-only">Điểm: </span>
            {score.label}
          </span>
        }
      />
      <TooltipContent className="max-w-60 leading-relaxed whitespace-normal">
        {score.tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

function CriterionFlags({ item }: { item: SubmittedCriterionListItem }) {
  return (
    <>
      {item.criterion.isMandatory && (
        <span className="rounded-full border border-rose-200/90 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
          Bắt buộc
        </span>
      )}
      {item.matchedAch?.isResubmitted && (
        <span className="rounded-full border border-amber-200/90 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200">
          Nộp lại
        </span>
      )}
    </>
  );
}

function CriterionStatus({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
        reviewStatusClass(status),
      )}
    >
      {isDoneItem({ hasSubmission: true, reviewStatus: status }) && (
        <Check className="size-3" aria-hidden="true" />
      )}
      {reviewStatusNames[status] || status}
    </span>
  );
}

const DESKTOP_COLUMNS = '@min-[38rem]:grid-cols-[minmax(0,1fr)_7rem_8rem_1rem]';

export function CriteriaList({
  onSelectCriterion,
  selectedCode,
  submittedCount,
  submittedCriteria,
}: CriteriaListProps) {
  const [viewMode, setViewMode] = usePersistentViewMode(
    'kstn_view_mode_application_criteria',
    'list',
  );

  return (
    <section aria-label="Danh sách tiêu chí sinh viên đã nộp" className="@container min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4 sm:gap-3">
        <h2 className="text-fg flex flex-wrap items-center gap-2 text-sm font-semibold sm:text-base">
          Tiêu chí đã nộp
          <span className="bg-accent-soft text-accent inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 text-xs font-bold tabular-nums">
            {submittedCount}
          </span>
        </h2>
        {submittedCount > 0 && (
          <ViewModeSwitch label="Chế độ xem tiêu chí" value={viewMode} onChange={setViewMode} />
        )}
      </div>

      {submittedCount === 0 ? (
        <EmptyState
          variant="dashed"
          icon={<ListChecks className="size-6" />}
          title="Sinh viên chưa nộp minh chứng"
          description="Hồ sơ này chưa có minh chứng nào được nộp."
        />
      ) : viewMode === 'list' ? (
        <DriveList>
          <DriveListHeader
            aria-hidden="true"
            className={cn('hidden @min-[38rem]:grid', DESKTOP_COLUMNS)}
          >
            <span>Tiêu chí</span>
            <span className="text-right">Điểm</span>
            <span>Trạng thái</span>
          </DriveListHeader>
          <ul aria-label="Danh sách tiêu chí đã nộp">
            {submittedCriteria.map((item) => {
              const code = item.criterion.code;
              const score = resolveDisplayScore(item);

              return (
                <li key={item.criterion.id || code}>
                  <DriveListRow
                    as="button"
                    onClick={() => onSelectCriterion(code)}
                    className={cn(
                      'focus-visible:outline-drive-blue w-full grid-cols-[minmax(0,1fr)_auto_1rem] gap-x-2 gap-y-2 px-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 @min-[38rem]:gap-x-4',
                      DESKTOP_COLUMNS,
                      code === selectedCode &&
                        'bg-drive-blue-container/25 hover:bg-drive-blue-container/35',
                    )}
                  >
                    <span className="col-span-2 col-start-1 row-start-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @min-[38rem]:col-span-1">
                      <span
                        className={cn(
                          'size-1.5 shrink-0 rounded-full',
                          reviewStatusDotClass(item.reviewStatus),
                        )}
                        aria-hidden="true"
                      />
                      <span className="text-fg group-hover:text-accent min-w-0 text-sm font-semibold [overflow-wrap:anywhere]">
                        {item.criterion.name}
                      </span>
                      <CriterionFlags item={item} />
                    </span>
                    <span
                      className={cn(
                        'col-start-1 row-start-2 text-xs font-semibold tabular-nums @min-[38rem]:col-start-2 @min-[38rem]:row-start-1 @min-[38rem]:text-right',
                        score.muted ? 'text-fg-muted' : 'text-fg',
                      )}
                    >
                      <CriterionScoreDisplay item={item} />
                    </span>
                    <span className="col-span-2 col-start-2 row-start-2 justify-self-end @min-[38rem]:col-span-1 @min-[38rem]:col-start-3 @min-[38rem]:row-start-1 @min-[38rem]:justify-self-start">
                      <CriterionStatus status={item.reviewStatus} />
                    </span>
                    <ChevronRight
                      className="text-fg-muted group-hover:text-accent col-start-3 row-start-1 size-4 justify-self-end @min-[38rem]:col-start-4"
                      aria-hidden="true"
                    />
                  </DriveListRow>
                </li>
              );
            })}
          </ul>
        </DriveList>
      ) : (
        <div className="grid gap-3.5 @min-[32rem]:grid-cols-2 @min-[58rem]:grid-cols-3">
          {submittedCriteria.map((item) => {
            const code = item.criterion.code;
            const score = resolveDisplayScore(item);

            return (
              <button
                key={item.criterion.id || code}
                type="button"
                onClick={() => onSelectCriterion(code)}
                className="group bg-drive-card hover:bg-drive-card-hover focus-visible:ring-accent/40 flex min-w-0 cursor-pointer flex-col gap-3 rounded-2xl p-4 text-left shadow-2xs transition-colors outline-none focus-visible:ring-2"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <IconTile className="bg-drive-surface">
                    <ListChecks className="size-4.5" />
                  </IconTile>
                  <span className="min-w-0">
                    <span className="text-fg group-hover:text-accent block text-sm font-semibold [overflow-wrap:anywhere]">
                      {item.criterion.name}
                    </span>
                    {(item.criterion.isMandatory || item.matchedAch?.isResubmitted) && (
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        <CriterionFlags item={item} />
                      </span>
                    )}
                  </span>
                </div>
                <span className="border-line/70 mt-auto flex w-full flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                  <span
                    className={cn(
                      'text-xs font-semibold tabular-nums',
                      score.muted ? 'text-fg-muted' : 'text-fg',
                    )}
                  >
                    <CriterionScoreDisplay item={item} />
                  </span>
                  <CriterionStatus status={item.reviewStatus} />
                </span>
                <span className="text-accent flex w-full items-center justify-between gap-2 text-xs font-semibold">
                  <span className="group-hover:underline">Mở biểu mẫu chấm</span>
                  <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
