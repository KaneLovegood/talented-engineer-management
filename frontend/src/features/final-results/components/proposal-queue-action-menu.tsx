'use client';

import {
  CalendarDays,
  Eye,
  FileCheck2,
  GraduationCap,
  MoreVertical,
  UsersRound,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  buildProposalListTitle,
  getProposalActionLabel,
  resolveProposalInspectHref,
} from '@/features/final-results/lib/proposal-queue-helpers';
import type { ProposalQueueItem } from '@/features/final-results/types/proposal-queue.types';

interface ProposalQueueActionMenuProps {
  isOpen?: boolean;
  item: ProposalQueueItem;
  onOpenChange?: (open: boolean) => void;
}

/** Overflow `⋮` action menu matching `ProgramsActionMenu` and `AdmissionCyclesActionMenu`. */
export function ProposalQueueActionMenu({
  isOpen,
  item,
  onOpenChange,
}: ProposalQueueActionMenuProps) {
  const router = useRouter();
  const title = buildProposalListTitle(item);
  const actionLabel = getProposalActionLabel(item);
  const inspectHref = resolveProposalInspectHref(item);

  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <SimpleTooltip content="Thao tác khác">
        <DropdownMenuTrigger
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isOpen) {
              (e.currentTarget as HTMLElement)?.blur();
            }
          }}
          aria-label={`Tùy chọn cho ${title}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
        >
          <MoreVertical className="size-4" />
        </DropdownMenuTrigger>
      </SimpleTooltip>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
      >
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            router.push(inspectHref);
          }}
        >
          {item.requiresMyAction ? (
            <FileCheck2 className="text-accent size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4 text-slate-500" aria-hidden="true" />
          )}
          <span>{actionLabel}</span>
        </DropdownMenuItem>
        {item.primaryClassId ? (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              router.push(
                `/dashboard/programs/${encodeURIComponent(item.programId)}/classes/${encodeURIComponent(item.primaryClassId!)}?cycleId=${encodeURIComponent(item.cycleId)}`,
              );
            }}
          >
            <UsersRound className="size-4 text-slate-500" aria-hidden="true" />
            <span>Xem lớp học</span>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            router.push(`/dashboard/admission-cycles/${encodeURIComponent(item.cycleId)}`);
          }}
        >
          <CalendarDays className="size-4 text-slate-500" aria-hidden="true" />
          <span>Xem đợt xét duyệt</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            router.push(`/dashboard/programs/${encodeURIComponent(item.programId)}`);
          }}
        >
          <GraduationCap className="size-4 text-slate-500" aria-hidden="true" />
          <span>Xem chương trình</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
