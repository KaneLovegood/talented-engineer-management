'use client';

import {
  Edit,
  Eye,
  LoaderCircle,
  MoreVertical,
  Pause,
  Play,
  PlusCircle,
  StopCircle,
  Trash2,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { clearCycleApplicationsReturnState } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';

interface AdmissionCyclesActionMenuProps {
  cycle: AdmissionCycle;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  vm: AdmissionCyclesViewModel;
}

export function AdmissionCyclesActionMenu({
  cycle,
  isOpen,
  onOpenChange,
  vm,
}: AdmissionCyclesActionMenuProps) {
  const router = useRouter();
  const {
    canUpdatePermission,
    hasDeletePermission,
    intakePausedMutation,
    isBusy,
    setIsDeleteModalOpen,
    setStatusTargetModal,
    setTargetCycle,
  } = vm;

  const isDraft = cycle.status === 'DRAFT';
  const isInProgress = cycle.status === 'IN_PROGRESS';
  const isEnded = cycle.status === 'ENDED' || cycle.status === 'PUBLISHED';

  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <SimpleTooltip content="Thao tác khác">
        <DropdownMenuTrigger
          type="button"
          disabled={isBusy}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isOpen) {
              (e.currentTarget as HTMLElement)?.blur();
            }
          }}
          aria-label={`Tùy chọn cho đợt ${cycle.name}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 disabled:opacity-50 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
        >
          {isBusy && vm.targetCycle?.id === cycle.id ? (
            <LoaderCircle className="size-4 animate-spin text-slate-500" />
          ) : (
            <MoreVertical className="size-4" />
          )}
        </DropdownMenuTrigger>
      </SimpleTooltip>

      <DropdownMenuContent
        side="bottom"
        align="end"
        className="min-w-[220px] rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-neutral-700 dark:bg-[#1e1f20]"
      >
        <div className="px-2.5 py-1.5">
          <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Trạng thái hiện tại
          </div>
          <div className="mt-1">
            <AdmissionCycleStatusBadge
              status={cycle.status}
              intakePaused={cycle.intakePaused}
              variant="dot"
            />
          </div>
        </div>

        <DropdownMenuSeparator className="-mx-1.5 my-1.5 h-px bg-slate-100 dark:bg-neutral-800" />

        {canUpdatePermission && (
          <>
            {isDraft && (
              <>
                <DropdownMenuItem
                  disabled={isBusy || Boolean(cycle.pausedForRuleSetEditVersionId)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setTargetCycle(cycle);
                    setStatusTargetModal('IN_PROGRESS');
                  }}
                >
                  <Play className="size-4 text-emerald-600" aria-hidden="true" />
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {cycle.pausedForRuleSetEditVersionId
                      ? 'Bắt đầu đợt (Đang sửa tiêu chí)'
                      : 'Bắt đầu đợt (Đang diễn ra)'}
                  </span>
                </DropdownMenuItem>
                {hasDeletePermission && (
                  <DropdownMenuItem
                    destructive
                    disabled={isBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setTargetCycle(cycle);
                      setIsDeleteModalOpen(true);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    <span>Xóa đợt xét tuyển</span>
                  </DropdownMenuItem>
                )}
              </>
            )}

            {isInProgress && (
              <>
                <DropdownMenuItem
                  disabled={
                    isBusy ||
                    (Boolean(cycle.intakePaused) && Boolean(cycle.pausedForRuleSetEditVersionId))
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    intakePausedMutation.mutate({
                      cycleId: cycle.id,
                      paused: !cycle.intakePaused,
                    });
                  }}
                >
                  {cycle.intakePaused ? (
                    <>
                      <Play className="size-4 text-blue-600" aria-hidden="true" />
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        {cycle.pausedForRuleSetEditVersionId
                          ? 'Tiếp tục nhận hồ sơ (Đang sửa tiêu chí)'
                          : 'Tiếp tục nhận hồ sơ'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Pause className="size-4 text-amber-600" aria-hidden="true" />
                      <span className="font-medium text-amber-700 dark:text-amber-400">
                        Tạm dừng nhận hồ sơ
                      </span>
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={isBusy}
                  onClick={(e) => {
                    e.stopPropagation();
                    setTargetCycle(cycle);
                    setStatusTargetModal('ENDED');
                  }}
                >
                  <StopCircle className="size-4 text-rose-600" aria-hidden="true" />
                  <span className="font-medium text-rose-700 dark:text-rose-400">Kết thúc đợt</span>
                </DropdownMenuItem>
              </>
            )}

            {(isDraft || isInProgress) && (
              <DropdownMenuItem
                disabled={isBusy}
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/dashboard/admission-cycles/${cycle.id}/edit`);
                }}
              >
                <Edit className="size-4 text-slate-500" aria-hidden="true" />
                <span>Chỉnh sửa thông tin đợt</span>
              </DropdownMenuItem>
            )}

            {isEnded && (
              <>
                {(cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION') && (
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      router.push(
                        `/dashboard/admission-cycles/new?programId=${cycle.programId}&sourceCycleId=${cycle.id}&type=${cycle.type}`,
                      );
                    }}
                  >
                    <PlusCircle className="size-4 text-blue-600" aria-hidden="true" />
                    <span>Tạo đợt xét bổ sung</span>
                  </DropdownMenuItem>
                )}
                {hasDeletePermission && (
                  <DropdownMenuItem
                    destructive
                    disabled={isBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setTargetCycle(cycle);
                      setIsDeleteModalOpen(true);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    <span>Xóa đợt xét tuyển</span>
                  </DropdownMenuItem>
                )}
              </>
            )}

            <DropdownMenuSeparator className="-mx-1.5 my-1.5 h-px bg-slate-100 dark:bg-neutral-800" />
          </>
        )}

        {isInProgress &&
          (cycle.type === 'PROMOTION' || cycle.type === 'ADMISSION') &&
          hasDeletePermission && (
            <DropdownMenuItem
              destructive
              disabled={isBusy}
              onClick={(e) => {
                e.stopPropagation();
                setTargetCycle(cycle);
                setIsDeleteModalOpen(true);
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>
                {cycle.type === 'PROMOTION' ? 'Xóa đợt xét lên lớp' : 'Xóa đợt xét đầu vào'}
              </span>
            </DropdownMenuItem>
          )}

        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            clearCycleApplicationsReturnState(cycle.id);
            router.push(`/dashboard/admission-cycles/${cycle.id}`);
          }}
        >
          <Eye className="size-4 text-slate-500" aria-hidden="true" />
          <span>Xem chi tiết đợt</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            clearCycleApplicationsReturnState(cycle.id);
            router.push(`/dashboard/admission-cycles/${cycle.id}?view=applications`);
          }}
        >
          <Users className="size-4 text-slate-500" aria-hidden="true" />
          <span>Xem hồ sơ</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
