'use client';

import { Check, ChevronDown, LoaderCircle } from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface ProgramStatusSelectorProps {
  canEditProgram?: boolean;
  className?: string;
  onStatusChange?: (status: 'ACTIVE' | 'INACTIVE') => void;
  status: string;
  statusPending?: boolean;
}

export function ProgramStatusSelector({
  canEditProgram = false,
  className,
  onStatusChange,
  status,
  statusPending = false,
}: ProgramStatusSelectorProps) {
  const isActive = status === 'ACTIVE';
  const isDraft = status === 'DRAFT';
  const isInactive = status === 'INACTIVE';

  let label = 'Tạm dừng';
  let badgeColor = 'border-amber-300/80 bg-amber-50 text-amber-900 hover:bg-amber-100';
  let dotColor = 'bg-amber-500';

  if (isActive) {
    label = 'Hoạt động';
    badgeColor = 'border-emerald-300/80 bg-emerald-50 text-emerald-900 hover:bg-emerald-100';
    dotColor = 'bg-emerald-500';
  } else if (isDraft) {
    label = 'Bản nháp';
    badgeColor = 'border-line-strong bg-surface-2 text-fg hover:bg-surface-3';
    dotColor = 'bg-fg-subtle';
  }

  // Nếu không có quyền thay đổi trạng thái hoặc không có hàm callback
  if (!canEditProgram || !onStatusChange) {
    return (
      <SimpleTooltip content="Trạng thái chương trình (chỉ Quản trị viên hoặc Người phụ trách có quyền thay đổi)">
        <span
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-2xs',
            badgeColor,
            className,
          )}
        >
          <span className={cn('size-2 rounded-full', dotColor)} />
          <span>{label}</span>
        </span>
      </SimpleTooltip>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <SimpleTooltip content="Nhấn để chọn trạng thái chương trình" side="bottom">
        <DropdownMenuTrigger
          type="button"
          disabled={statusPending}
          className={cn(
            'group inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-2xs transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30',
            badgeColor,
            statusPending && 'cursor-wait opacity-80',
            className,
          )}
          aria-label={`Trạng thái: ${label}. Nhấn để chọn trạng thái khác`}
        >
          {statusPending ? (
            <LoaderCircle className="size-3 animate-spin text-slate-500" />
          ) : (
            <span className={cn('size-2 rounded-full', dotColor)} />
          )}
          <span>{label}</span>
          <ChevronDown className="size-3 text-slate-400 transition-transform group-hover:text-slate-700 data-[popup-open]:rotate-180" />
        </DropdownMenuTrigger>
      </SimpleTooltip>

      <DropdownMenuContent
        side="bottom"
        align="start"
        className="border-line bg-surface min-w-[210px] rounded-2xl border p-1.5 shadow-lg"
      >
        <DropdownMenuLabel className="text-fg-subtle text-[10px] font-semibold tracking-wider uppercase">
          Chuyển trạng thái
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {/* Lựa chọn 1: Hoạt động */}
        <DropdownMenuItem
          disabled={statusPending || isActive}
          onClick={(e) => {
            e.stopPropagation();
            onStatusChange('ACTIVE');
          }}
          className={cn(
            'flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium',
            isActive && 'bg-emerald-50/70 font-semibold text-emerald-900 dark:text-emerald-200',
          )}
        >
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-500" />
            <div className="flex flex-col">
              <span className="text-fg font-semibold">Hoạt động</span>
              <span className="text-fg-muted text-[11px]">Mở xét tuyển & nhận sinh viên</span>
            </div>
          </div>
          {isActive && <Check className="size-4 shrink-0 text-emerald-600" />}
        </DropdownMenuItem>

        {/* Lựa chọn 2: Tạm dừng */}
        <DropdownMenuItem
          disabled={statusPending || isInactive}
          onClick={(e) => {
            e.stopPropagation();
            onStatusChange('INACTIVE');
          }}
          className={cn(
            'flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium',
            isInactive && 'bg-amber-50/70 font-semibold text-amber-900 dark:text-amber-200',
          )}
        >
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-amber-500" />
            <div className="flex flex-col">
              <span className="text-fg font-semibold">Tạm dừng</span>
              <span className="text-fg-muted text-[11px]">Tạm ngừng mở đợt & tiếp nhận</span>
            </div>
          </div>
          {isInactive && <Check className="size-4 shrink-0 text-amber-600" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
