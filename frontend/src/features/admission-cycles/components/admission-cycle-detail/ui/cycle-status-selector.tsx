'use client';

import { Check, ChevronDown, LoaderCircle } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { cn } from '@/lib/utils';

interface CycleStatusSelectorProps {
  className?: string;
  vm: AdmissionCycleDetailVM;
}

interface StatusOptionRowProps {
  active?: boolean;
  activeBgClass?: string;
  checkClass?: string;
  description: string;
  disabled?: boolean;
  dotClass: string;
  label: string;
  onSelect: () => void;
}

function getCyclePillVisual(status: string, intakePaused?: boolean) {
  if (status === 'DRAFT') {
    return {
      dotClass: 'bg-amber-500',
      label: 'Nháp',
      pillClass:
        'border-amber-200/80 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950/80',
    };
  }
  if (status === 'IN_PROGRESS' && intakePaused) {
    return {
      dotClass: 'bg-rose-500',
      label: 'Tạm dừng nhận hồ sơ',
      pillClass:
        'border-rose-200/80 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950/80',
    };
  }
  if (status === 'IN_PROGRESS') {
    return {
      dotClass: 'bg-emerald-500',
      label: 'Đang diễn ra',
      pillClass:
        'border-emerald-200/80 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80',
    };
  }
  return {
    dotClass: 'bg-slate-500',
    label: 'Đã kết thúc',
    pillClass:
      'border-slate-200/80 bg-slate-100 text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  };
}

function StatusOptionRow({
  active = false,
  activeBgClass,
  checkClass,
  description,
  disabled = false,
  dotClass,
  label,
  onSelect,
}: StatusOptionRowProps) {
  return (
    <DropdownMenuItem
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={cn(
        'flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium',
        active && [
          activeBgClass,
          'font-semibold data-[disabled]:cursor-default data-[disabled]:opacity-100',
        ],
      )}
    >
      <div className="flex items-center gap-2">
        <span className={cn('size-2 shrink-0 rounded-full', dotClass)} />
        <div className="flex flex-col">
          <span className="text-fg font-semibold">{label}</span>
          <span className="text-fg-muted text-[11px]">{description}</span>
        </div>
      </div>
      {active && <Check className={cn('size-4 shrink-0', checkClass)} />}
    </DropdownMenuItem>
  );
}

/** Pill chọn và chuyển trạng thái trực tiếp tại chỗ cho màn hình chi tiết đợt xét tuyển. */
export function CycleStatusSelector({ className, vm }: CycleStatusSelectorProps) {
  const {
    canManageCycle,
    cycle,
    editMutation,
    hasUpdatePermission,
    intakePausedMutation,
    setIsEndModalOpen,
    setStatusTarget,
    statusMutation,
  } = vm;

  if (!cycle) {
    return null;
  }

  const isDraft = cycle.status === 'DRAFT';
  const isInProgress = cycle.status === 'IN_PROGRESS';
  const isEnded = cycle.status === 'ENDED' || cycle.status === 'PUBLISHED';
  const isPaused = Boolean(cycle.intakePaused);
  const isLockedForRuleSetEdit = Boolean(cycle.pausedForRuleSetEditVersionId);
  const canChangeStatus = !isEnded && (hasUpdatePermission || canManageCycle);
  const statusPending =
    statusMutation.isPending || intakePausedMutation.isPending || editMutation.isPending;

  const visual = getCyclePillVisual(cycle.status, cycle.intakePaused);

  if (!canChangeStatus) {
    const tooltipText = isEnded
      ? 'Đợt xét tuyển đã kết thúc'
      : 'Trạng thái đợt xét tuyển (chỉ Quản trị viên hoặc Người phụ trách có quyền thay đổi)';

    return (
      <SimpleTooltip content={tooltipText}>
        <span
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold shadow-2xs',
            visual.pillClass,
            className,
          )}
        >
          <span className={cn('size-2 rounded-full', visual.dotClass)} />
          <span>{visual.label}</span>
        </span>
      </SimpleTooltip>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <SimpleTooltip content="Nhấn để chuyển trạng thái đợt xét tuyển" side="bottom">
        <DropdownMenuTrigger
          type="button"
          disabled={statusPending}
          aria-label={`Trạng thái: ${visual.label}. Nhấn để chuyển trạng thái`}
          className={cn(
            'group inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold shadow-2xs transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30',
            visual.pillClass,
            statusPending && 'cursor-wait opacity-80',
            className,
          )}
        >
          {statusPending ? (
            <LoaderCircle className="size-3 animate-spin opacity-75" />
          ) : (
            <span className={cn('size-2 rounded-full', visual.dotClass)} />
          )}
          <span>{visual.label}</span>
          <ChevronDown className="size-3 opacity-70 transition-transform group-data-[popup-open]:rotate-180" />
        </DropdownMenuTrigger>
      </SimpleTooltip>

      <DropdownMenuContent
        side="bottom"
        align="end"
        className="border-line bg-surface min-w-[248px] rounded-2xl border p-1.5 shadow-lg"
      >
        <DropdownMenuLabel className="text-fg-subtle text-[10px] font-semibold tracking-wider uppercase">
          Chuyển trạng thái
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {isDraft && (
          <>
            <StatusOptionRow
              active
              activeBgClass="bg-amber-50/70 dark:bg-amber-950/40"
              checkClass="text-amber-600 dark:text-amber-400"
              description="Đang chuẩn bị, chưa mở nhận hồ sơ"
              disabled
              dotClass="bg-amber-500"
              label="Nháp"
              onSelect={() => {}}
            />
            <StatusOptionRow
              description={
                isLockedForRuleSetEdit
                  ? 'Bắt đầu đợt đang tạm khóa do bộ tiêu chí đang chỉnh sửa'
                  : 'Bắt đầu đợt & mở tiếp nhận hồ sơ'
              }
              disabled={statusPending || isLockedForRuleSetEdit}
              dotClass="bg-emerald-500"
              label="Đang diễn ra"
              onSelect={() => setStatusTarget('IN_PROGRESS')}
            />
          </>
        )}

        {isInProgress && (
          <>
            <StatusOptionRow
              active={!isPaused}
              activeBgClass="bg-emerald-50/70 dark:bg-emerald-950/40"
              checkClass="text-emerald-600 dark:text-emerald-400"
              description={
                isLockedForRuleSetEdit
                  ? 'Đang tạm khóa do bộ tiêu chí đang chỉnh sửa'
                  : 'Đang mở tiếp nhận hồ sơ & xét duyệt'
              }
              disabled={statusPending || !isPaused || isLockedForRuleSetEdit}
              dotClass="bg-emerald-500"
              label="Đang diễn ra"
              onSelect={() => intakePausedMutation.mutate(false)}
            />
            <StatusOptionRow
              active={isPaused}
              activeBgClass="bg-rose-50/70 dark:bg-rose-950/40"
              checkClass="text-rose-600 dark:text-rose-400"
              description="Tạm ngưng nhận hồ sơ mới từ sinh viên"
              disabled={statusPending || isPaused}
              dotClass="bg-rose-500"
              label="Tạm dừng nhận hồ sơ"
              onSelect={() => intakePausedMutation.mutate(true)}
            />
            <DropdownMenuSeparator />
            <StatusOptionRow
              description="Đóng đợt xét tuyển & chốt danh sách"
              disabled={statusPending}
              dotClass="bg-slate-500"
              label="Đã kết thúc"
              onSelect={() => setIsEndModalOpen(true)}
            />
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
