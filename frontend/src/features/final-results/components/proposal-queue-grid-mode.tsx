'use client';

import { AlertCircle, Calendar, FileCheck2 } from 'lucide-react';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import {
  buildProposalListTitle,
  getCycleTypeLabel,
  getProposalAttentionMeta,
  getProposalStatusMeta,
} from '@/features/final-results/lib/proposal-queue-helpers';
import type { ProposalQueueItem } from '@/features/final-results/types/proposal-queue.types';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';
import { cn } from '@/lib/utils';

import { ProposalQueueActionMenu } from './proposal-queue-action-menu';

interface ProposalQueueGridModeProps {
  items: ProposalQueueItem[];
  onNavigate: (item: ProposalQueueItem) => void;
  viewMode: ViewMode;
}

/** Card grid view matching `ProgramsGridMode` and `AdmissionCyclesGridMode`. */
export function ProposalQueueGridMode({
  items,
  onNavigate,
  viewMode,
}: ProposalQueueGridModeProps) {
  return (
    <div
      className={cn(
        'min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4',
        viewMode === 'list' ? 'sm:hidden' : '',
      )}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => {
          const statusMeta = getProposalStatusMeta(item.proposalStatus, item.rectorDecision);
          const attentionMeta = getProposalAttentionMeta(item);
          const listTitle = buildProposalListTitle(item);

          return (
            <div
              key={item.cycleId}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                if (shouldIgnoreCardActivation(event)) {
                  return;
                }
                onNavigate(item);
              }}
              onKeyDown={(event) => handleInteractiveCardKeyDown(event, () => onNavigate(item))}
              className={cn(
                'group bg-drive-card hover:bg-drive-card-hover active:bg-drive-card-hover focus-visible:ring-accent/40 flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 dark:active:bg-neutral-800',
                attentionMeta?.cardHighlightClass,
              )}
            >
              <div>
                {/* Header thẻ: Icon + Mã chương trình & Lớp + Menu 3 chấm chuẩn Google Drive */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <FileCheck2 className="size-5" aria-hidden="true" />
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-xs font-semibold text-slate-700 dark:text-neutral-300">
                        {item.primaryClassCode || item.programCode || '—'}
                      </span>
                      <span className="truncate text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        {getCycleTypeLabel(item.cycleType)}
                      </span>
                    </div>
                  </div>

                  <div className="-mr-1 shrink-0" onClick={(event) => event.stopPropagation()}>
                    <ProposalQueueActionMenu item={item} />
                  </div>
                </div>

                {/* Tên danh sách */}
                <div className="mt-3">
                  <h3
                    title={listTitle}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {listTitle}
                  </h3>
                </div>

                {/* Thông tin phụ: Chương trình & Đợt */}
                <div className="mt-2.5 space-y-1 text-xs text-slate-500 dark:text-neutral-400">
                  {item.primaryClassCode ? (
                    <p title={item.programName} className="truncate">
                      {item.programName}
                    </p>
                  ) : null}
                  <div className="flex items-center gap-1.5">
                    <Calendar className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span className="truncate">
                      Đợt {item.roundNumber}
                      {item.academicYear ? ` (${item.academicYear})` : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Chân thẻ: Trạng thái phê duyệt & nhãn cần xử lý */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5 text-xs dark:border-neutral-700/60">
                <span
                  className={cn(
                    'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                    statusMeta.badgeClass,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn('size-1.5 shrink-0 rounded-full', statusMeta.dotClass)}
                  />
                  <span className="truncate">{statusMeta.label}</span>
                </span>

                {attentionMeta ? (
                  <span
                    title={attentionMeta.tooltip}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap',
                      attentionMeta.badgeClass,
                    )}
                  >
                    <AlertCircle
                      className={cn('size-3 shrink-0', attentionMeta.iconClass)}
                      aria-hidden="true"
                    />
                    <span>{attentionMeta.label}</span>
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
