'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Eye,
  LoaderCircle,
  Pause,
  Play,
  SlidersHorizontal,
  StopCircle,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  admissionCycleErrorMessage,
  updateAdmissionCycleIntakePaused,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import {
  admissionCycleQueryKeys,
  cycleEndSummaryQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type {
  AdmissionCycle,
  AdmissionCycleStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

interface AdmissionCycleStatusActionProps {
  cycle: AdmissionCycle;
}

export function AdmissionCycleStatusAction({ cycle }: AdmissionCycleStatusActionProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [statusTargetModal, setStatusTargetModal] = useState<AdmissionCycleStatus | null>(null);

  const isEndModalOpen = statusTargetModal === 'ENDED';
  const endSummaryQuery = useQuery({
    ...cycleEndSummaryQueryOptions(cycle.id),
    enabled: isEndModalOpen && Boolean(cycle.id),
  });

  const intakePausedMutation = useMutation({
    mutationFn: (paused: boolean) => updateAdmissionCycleIntakePaused(cycle.id, paused),
    onError: (error: any) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycle.id), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success(
        updated.intakePaused
          ? 'Đã tạm dừng nhận hồ sơ cho đợt này.'
          : 'Đã tiếp tục nhận hồ sơ cho đợt này.',
      );
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: AdmissionCycleStatus) => updateAdmissionCycleStatus(cycle.id, status),
    onError: (error: any) => {
      notification.error(admissionCycleErrorMessage(error));
      setStatusTargetModal(null);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycle.id), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã cập nhật trạng thái đợt xét tuyển.');
      setStatusTargetModal(null);
    },
  });

  const isPending = intakePausedMutation.isPending || statusMutation.isPending;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          type="button"
          title="Chỉnh sửa trạng thái đợt"
          aria-label={`Chỉnh sửa trạng thái đợt ${cycle.name}`}
          disabled={isPending}
          className="hover:text-accent data-[popup-open]:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 disabled:opacity-50 data-[popup-open]:bg-slate-100"
        >
          {isPending ? (
            <LoaderCircle className="size-4 animate-spin text-slate-500" />
          ) : (
            <SlidersHorizontal className="size-4" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end" className="min-w-[210px]">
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
          <DropdownMenuSeparator />

          {cycle.status === 'DRAFT' && (
            <DropdownMenuItem
              disabled={isPending}
              onClick={() => setStatusTargetModal('IN_PROGRESS')}
            >
              <Play className="size-4 text-emerald-600" aria-hidden="true" />
              <span className="font-medium text-emerald-700">Bắt đầu đợt (Đang diễn ra)</span>
            </DropdownMenuItem>
          )}

          {cycle.status === 'IN_PROGRESS' && (
            <>
              <DropdownMenuItem
                disabled={isPending}
                onClick={() => intakePausedMutation.mutate(!cycle.intakePaused)}
              >
                {cycle.intakePaused ? (
                  <>
                    <Play className="size-4 text-blue-600" aria-hidden="true" />
                    <span className="font-medium text-blue-700">Tiếp tục nhận hồ sơ</span>
                  </>
                ) : (
                  <>
                    <Pause className="size-4 text-amber-600" aria-hidden="true" />
                    <span className="font-medium text-amber-700">Tạm dừng nhận hồ sơ</span>
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={isPending} onClick={() => setStatusTargetModal('ENDED')}>
                <StopCircle className="size-4 text-rose-600" aria-hidden="true" />
                <span className="font-medium text-rose-700">Kết thúc đợt</span>
              </DropdownMenuItem>
            </>
          )}

          {cycle.status === 'ENDED' && (
            <div className="px-2.5 py-1.5 text-xs text-slate-400 italic">
              Đợt đã kết thúc, không thể thay đổi trạng thái.
            </div>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => router.push(`/dashboard/admission-cycles/${cycle.id}/applications`)}
          >
            <Users className="size-4 text-slate-500" aria-hidden="true" />
            <span>Danh sách hồ sơ nộp</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(`/dashboard/admission-cycles/${cycle.id}`)}>
            <Eye className="size-4 text-slate-500" aria-hidden="true" />
            <span>Xem chi tiết đợt</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* CONFIRM START CYCLE */}
      <ConfirmationModal
        isOpen={statusTargetModal === 'IN_PROGRESS'}
        onClose={() => setStatusTargetModal(null)}
        onConfirm={() => statusMutation.mutate('IN_PROGRESS')}
        isLoading={statusMutation.isPending}
        title="Xác nhận bắt đầu đợt xét tuyển"
        description={`Bạn có chắc chắn muốn chuyển đợt "${cycle.name}" sang trạng thái "Đang diễn ra"? Sinh viên sẽ có thể nộp hồ sơ vào đợt này.`}
        confirmText="Bắt đầu đợt"
        cancelText="Hủy"
      />

      {/* CONFIRM END CYCLE */}
      <ConfirmationModal
        isOpen={statusTargetModal === 'ENDED'}
        onClose={() => setStatusTargetModal(null)}
        onConfirm={() => statusMutation.mutate('ENDED')}
        isLoading={statusMutation.isPending || endSummaryQuery.isLoading}
        confirmDisabled={Boolean(
          endSummaryQuery.isLoading || (endSummaryQuery.data?.pendingCount ?? 0) > 0,
        )}
        title="Xác nhận kết thúc đợt xét tuyển"
        description="Bạn có chắc chắn muốn kết thúc đợt xét tuyển này? Đợt sau khi kết thúc sẽ không thể mở lại."
        confirmText="Xác nhận kết thúc đợt"
        cancelText="Đóng"
      >
        <div className="space-y-3 pt-1 text-xs">
          {endSummaryQuery.isLoading ? (
            <div className="flex items-center justify-center p-4">
              <LoaderCircle className="size-5 animate-spin text-slate-500" />
              <span className="ml-2 text-slate-600">Đang kiểm tra số liệu hồ sơ...</span>
            </div>
          ) : endSummaryQuery.data ? (
            <>
              {endSummaryQuery.data.pendingCount > 0 ? (
                <div className="rounded-xl border border-rose-200/90 bg-rose-50/80 p-3.5 text-rose-900 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-200">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <div className="flex-1 space-y-1 text-left">
                      <p className="font-semibold text-rose-950 dark:text-rose-100">
                        Không thể kết thúc sớm!
                      </p>
                      <p className="leading-relaxed text-rose-800 dark:text-rose-300">
                        Còn {endSummaryQuery.data.pendingCount} hồ sơ chưa duyệt hoặc đang chờ bổ
                        sung. Bạn phải xử lý xong toàn bộ hồ sơ trước khi có thể kết thúc đợt thủ
                        công.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="flex-1 space-y-1.5 text-left">
                      <p className="font-semibold text-amber-950 dark:text-amber-100">
                        Lưu ý khi kết thúc đợt:
                      </p>
                      <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                        <li className="flex items-start gap-2">
                          <span className="font-bold text-amber-500">•</span>
                          <span>Không tiếp nhận hồ sơ mới nữa.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-bold text-amber-500">•</span>
                          <span>Sinh viên vẫn được nộp lại hoặc bổ sung minh chứng.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-bold text-amber-500">•</span>
                          <span>Giảng viên vẫn có thể tiếp tục duyệt hồ sơ.</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-bold text-amber-500">•</span>
                          <span className="font-medium text-amber-900 dark:text-amber-200">
                            Đợt xét tuyển sau khi kết thúc sẽ không thể mở lại.
                          </span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </ConfirmationModal>
    </>
  );
}
