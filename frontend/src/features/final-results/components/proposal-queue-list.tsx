'use client';

import { AlertCircle, CalendarDays, Eye, FileCheck2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { DriveList, DriveListHeader, DriveListRow } from '@/components/ui/drive-list';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  buildProposalListTitle,
  getCycleTypeLabel,
  getProposalActionLabel,
  getProposalAttentionMeta,
  getProposalStatusMeta,
  resolveProposalInspectHref,
} from '@/features/final-results/lib/proposal-queue-helpers';
import type { ProposalQueueItem } from '@/features/final-results/types/proposal-queue.types';
import { cn } from '@/lib/utils';

import { ProposalQueueActionMenu } from './proposal-queue-action-menu';

interface ProposalQueueListProps {
  items: ProposalQueueItem[];
  onNavigate: (item: ProposalQueueItem) => void;
}

const DESKTOP_GRID_COLS = 'grid-cols-[minmax(0,2.5fr)_minmax(180px,260px)_140px]';

/** Desktop list table matching `ProgramsListMode` and `AdmissionCyclesListMode`. */
export function ProposalQueueList({ items, onNavigate }: ProposalQueueListProps) {
  const router = useRouter();
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [suppressedRowId, setSuppressedRowId] = useState<string | null>(null);

  return (
    <DriveList
      className="hidden flex-1 flex-col sm:flex"
      role="table"
      aria-label="Danh sách tờ trình phê duyệt"
    >
      <DriveListHeader role="row" className={DESKTOP_GRID_COLS}>
        <div role="columnheader">Nội dung trình duyệt</div>
        <div role="columnheader">Trạng thái</div>
        <div role="columnheader" className="text-right">
          Thao tác
        </div>
      </DriveListHeader>

      <div className="w-full">
        {items.map((item) => {
          const statusMeta = getProposalStatusMeta(item.proposalStatus, item.rectorDecision);
          const attentionMeta = getProposalAttentionMeta(item);
          const listTitle = buildProposalListTitle(item);
          const inspectHref = resolveProposalInspectHref(item);
          const actionLabel = getProposalActionLabel(item);
          const isMenuOpen = openMenuId === item.cycleId;
          const isRowHovered = hoveredRowId === item.cycleId;
          const isSuppressed = suppressedRowId === item.cycleId;
          const isActionsVisible = (isRowHovered || isMenuOpen) && !isSuppressed;

          return (
            <DriveListRow
              key={item.cycleId}
              role="row"
              tabIndex={0}
              onMouseEnter={() => {
                setHoveredRowId(item.cycleId);
                if (suppressedRowId === item.cycleId) {
                  setSuppressedRowId(null);
                }
              }}
              onMouseLeave={() => {
                setHoveredRowId((prev) => (prev === item.cycleId ? null : prev));
                setSuppressedRowId((prev) => (prev === item.cycleId ? null : prev));
              }}
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                onNavigate(item);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  const target = event.target as HTMLElement;
                  if (
                    target.closest(
                      'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                    )
                  ) {
                    return;
                  }
                  onNavigate(item);
                }
              }}
              className={cn(DESKTOP_GRID_COLS, attentionMeta?.rowHighlightClass)}
            >
              {/* Cột 1: Tên danh sách & ngữ cảnh chương trình */}
              <div role="cell" className="min-w-0 pr-2">
                <div className="flex items-start gap-2.5">
                  <div className="pt-1.5">
                    <SimpleTooltip content={statusMeta.label}>
                      <span
                        className={cn('block size-2 shrink-0 rounded-full', statusMeta.dotClass)}
                        aria-label={statusMeta.label}
                      />
                    </SimpleTooltip>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <SimpleTooltip side="top" align="start" content={listTitle}>
                        <div className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100">
                          {listTitle}
                        </div>
                      </SimpleTooltip>
                      {attentionMeta ? (
                        <SimpleTooltip content={attentionMeta.tooltip}>
                          <span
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
                        </SimpleTooltip>
                      ) : null}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-neutral-400">
                      {item.primaryClassCode ? (
                        <>
                          <span className="truncate font-medium text-slate-600 dark:text-neutral-300">
                            {item.programName}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      ) : null}
                      <span>{getCycleTypeLabel(item.cycleType)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Đợt {item.roundNumber}
                        {item.academicYear ? ` (${item.academicYear})` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cột 2: Trạng thái */}
              <div role="cell" className="min-w-0">
                <span
                  className={cn(
                    'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                    statusMeta.badgeClass,
                  )}
                >
                  <span className="truncate">{statusMeta.label}</span>
                </span>
              </div>

              {/* Cột 3: Thao tác — nút icon hiện khi hover + menu 3 chấm luôn hiện (đồng bộ các danh sách khác) */}
              <div
                role="cell"
                className="flex items-center justify-end"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex shrink-0 items-center gap-0.5">
                  <div
                    className={`flex items-center gap-0.5 transition-opacity duration-150 ${
                      isActionsVisible
                        ? 'pointer-events-auto opacity-100'
                        : 'pointer-events-none opacity-0'
                    }`}
                  >
                    <SimpleTooltip content={actionLabel}>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          router.push(inspectHref);
                        }}
                        aria-label={actionLabel}
                        className={cn(
                          'flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors',
                          item.requiresMyAction
                            ? 'text-accent hover:bg-accent-soft/70 active:bg-accent-soft'
                            : 'text-slate-500 hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white',
                        )}
                      >
                        {item.requiresMyAction ? (
                          <FileCheck2 className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </SimpleTooltip>

                    <SimpleTooltip content="Xem đợt xét duyệt">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          router.push(
                            `/dashboard/admission-cycles/${encodeURIComponent(item.cycleId)}`,
                          );
                        }}
                        aria-label="Xem đợt xét duyệt"
                        className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                      >
                        <CalendarDays className="size-4" />
                      </button>
                    </SimpleTooltip>
                  </div>

                  <ProposalQueueActionMenu
                    item={item}
                    isOpen={isMenuOpen}
                    onOpenChange={(open) => {
                      if (open) {
                        setOpenMenuId(item.cycleId);
                        setSuppressedRowId(null);
                      } else {
                        setOpenMenuId(null);
                        setSuppressedRowId(item.cycleId);
                      }
                    }}
                  />
                </div>
              </div>
            </DriveListRow>
          );
        })}
      </div>
    </DriveList>
  );
}
