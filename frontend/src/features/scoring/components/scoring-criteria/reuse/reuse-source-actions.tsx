'use client';

import { Copy, Eye, LoaderCircle, MoreVertical } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ReusableSourceSummary } from '@/features/scoring/types/scoring.types';

interface ReuseSourceRowActionsProps {
  disabled: boolean;
  isActionsVisible?: boolean;
  isCopyingThisRow: boolean;
  onInspect: (source: ReusableSourceSummary) => void;
  onOpenChange?: (open: boolean) => void;
  onQuickCopyAll: (source: ReusableSourceSummary) => void;
  showQuickActions?: boolean;
  source: ReusableSourceSummary;
}

export function ReuseSourceRowActions({
  disabled,
  isActionsVisible = false,
  isCopyingThisRow,
  onInspect,
  onOpenChange,
  onQuickCopyAll,
  showQuickActions = true,
  source,
}: ReuseSourceRowActionsProps) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {showQuickActions ? (
        <div
          className={`flex items-center gap-0.5 transition-opacity duration-150 ${
            isActionsVisible || isCopyingThisRow
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          <SimpleTooltip content="Xem & chọn tiêu chí">
            <button
              type="button"
              disabled={disabled}
              onClick={(event) => {
                event.stopPropagation();
                onInspect(source);
              }}
              aria-label={`Xem và chọn tiêu chí của ${source.name}`}
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
            >
              <Eye className="size-4" aria-hidden="true" />
            </button>
          </SimpleTooltip>

          <SimpleTooltip content="Dùng trọn bộ (tiêu chí + mẫu đơn)">
            <button
              type="button"
              disabled={disabled}
              onClick={(event) => {
                event.stopPropagation();
                onQuickCopyAll(source);
              }}
              aria-label={`Dùng trọn bộ ${source.name}`}
              className="hover:bg-accent-soft/70 hover:text-accent flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-300"
            >
              {isCopyingThisRow ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
            </button>
          </SimpleTooltip>
        </div>
      ) : null}

      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger
          disabled={disabled}
          aria-label={`Thao tác cho ${source.name}`}
          title="Thao tác"
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
        >
          {isCopyingThisRow && !showQuickActions ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <MoreVertical className="size-4" aria-hidden="true" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end">
          <DropdownMenuItem disabled={disabled} onClick={() => onInspect(source)}>
            <Eye className="size-4" aria-hidden="true" />
            Xem &amp; chọn tiêu chí
          </DropdownMenuItem>
          <DropdownMenuItem disabled={disabled} onClick={() => onQuickCopyAll(source)}>
            <Copy className="size-4" aria-hidden="true" />
            Dùng trọn bộ (kèm mẫu đơn)
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
