'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit,
  Eye,
  LoaderCircle,
  MoreVertical,
  Pause,
  Play,
  RotateCcw,
  StopCircle,
  Trash2,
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
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  admissionCycleErrorMessage,
  deleteAdmissionCycle,
  updateAdmissionCycleIntakePaused,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { ReopenCycleModal } from '@/features/admission-cycles/components/reopen-cycle-modal';
import {
  admissionCycleQueryKeys,
  cycleEndSummaryQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type {
  AdmissionCycle,
  AdmissionCycleStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification } from '@/lib/notification';

interface AdmissionCycleRowActionsProps {
  canDeletePermission?: boolean;
  canUpdatePermission: boolean;
  cycle: AdmissionCycle;
}

export function AdmissionCycleRowActions({
  canDeletePermission,
  canUpdatePermission,
  cycle,
}: AdmissionCycleRowActionsProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { canDelete, user } = useRbac();
  const [statusTargetModal, setStatusTargetModal] = useState<AdmissionCycleStatus | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteAdminReason, setDeleteAdminReason] = useState('');
  const [isReopenModalOpen, setIsReopenModalOpen] = useState(false);

  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
  const isMajorHead = user?.roleCodes?.includes('MAJOR_HEAD') ?? false;
  const hasDeletePermission =
    canDeletePermission ??
    (isSystemAdmin ||
      (isMajorHead && Boolean(user?.majorCodes?.length)) ||
      canDelete('PROGRAM_CYCLE'));

  const canEditCycle = canUpdatePermission && cycle.status === 'DRAFT';
  const isEndModalOpen = statusTargetModal === 'ENDED';
  const endSummaryQuery = useQuery({
    ...cycleEndSummaryQueryOptions(cycle.id),
    enabled: isEndModalOpen && Boolean(cycle.id),
  });

  const intakePausedMutation = useMutation({
    mutationFn: (paused: boolean) => updateAdmissionCycleIntakePaused(cycle.id, paused),
    onError: (error: unknown) => {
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
    mutationFn: (variables: {
      applicationEndAt?: string;
      reviewEndAt?: string;
      status: AdmissionCycleStatus;
    }) =>
      updateAdmissionCycleStatus(cycle.id, variables.status, {
        applicationEndAt: variables.applicationEndAt,
        reviewEndAt: variables.reviewEndAt,
      }),
    onError: (error: unknown) => {
      notification.error(admissionCycleErrorMessage(error));
      setStatusTargetModal(null);
      setIsReopenModalOpen(false);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycle.id), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã cập nhật trạng thái đợt xét tuyển.');
      setStatusTargetModal(null);
      setIsReopenModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reason?: string) => deleteAdmissionCycle(cycle.id, reason),
    onError: (error: unknown) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã xóa đợt xét tuyển thành công.');
      setIsDeleteModalOpen(false);
      setDeleteAdminReason('');
    },
  });

  const isBusy =
    intakePausedMutation.isPending || statusMutation.isPending || deleteMutation.isPending;

  return (
    <>
      <div className="flex items-center justify-end gap-1">
        <SimpleTooltip content="Xem chi tiết đợt">
          <button
            type="button"
            onClick={() => router.push(`/dashboard/admission-cycles/${cycle.id}`)}
            title="Xem chi tiết đợt"
            aria-label={`Xem chi tiết đợt ${cycle.name}`}
            className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
          >
            <Eye className="size-4" />
          </button>
        </SimpleTooltip>

        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            title="Thao tác"
            aria-label={`Thao tác cho đợt ${cycle.name}`}
            disabled={isBusy}
            className="hover:text-accent data-[popup-open]:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 disabled:opacity-50 data-[popup-open]:bg-slate-100"
          >
            {isBusy ? (
              <LoaderCircle className="size-4 animate-spin text-slate-500" />
            ) : (
              <MoreVertical className="size-4" />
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

            {canUpdatePermission && (
              <>
                {cycle.status === 'DRAFT' && (
                  <>
                    <DropdownMenuItem
                      disabled={isBusy}
                      onClick={() => setStatusTargetModal('IN_PROGRESS')}
                    >
                      <Play className="size-4 text-emerald-600" aria-hidden="true" />
                      <span className="font-medium text-emerald-700">
                        Bắt đầu đợt (Đang diễn ra)
                      </span>
                    </DropdownMenuItem>
                    {canEditCycle && (
                      <DropdownMenuItem
                        disabled={isBusy}
                        onClick={() => router.push(`/dashboard/admission-cycles/${cycle.id}/edit`)}
                      >
                        <Edit className="size-4 text-slate-500" aria-hidden="true" />
                        <span>Chỉnh sửa thông tin đợt</span>
                      </DropdownMenuItem>
                    )}
                    {hasDeletePermission && (
                      <DropdownMenuItem
                        destructive
                        disabled={isBusy}
                        onClick={() => {
                          setDeleteAdminReason('');
                          setIsDeleteModalOpen(true);
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                        <span>Xóa đợt xét tuyển</span>
                      </DropdownMenuItem>
                    )}
                  </>
                )}

                {cycle.status === 'IN_PROGRESS' && (
                  <>
                    <DropdownMenuItem
                      disabled={isBusy}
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
                    <DropdownMenuItem
                      disabled={isBusy}
                      onClick={() => setStatusTargetModal('ENDED')}
                    >
                      <StopCircle className="size-4 text-rose-600" aria-hidden="true" />
                      <span className="font-medium text-rose-700">Kết thúc đợt</span>
                    </DropdownMenuItem>
                  </>
                )}

                {cycle.status === 'ENDED' && (
                  <>
                    <div className="px-2.5 py-1.5 text-xs text-slate-400 italic">
                      Đợt đã kết thúc.
                    </div>
                    <DropdownMenuItem disabled={isBusy} onClick={() => setIsReopenModalOpen(true)}>
                      <RotateCcw className="size-4 text-blue-600" aria-hidden="true" />
                      <span className="font-medium text-blue-700">Mở lại đợt xét tuyển</span>
                    </DropdownMenuItem>
                    {hasDeletePermission && (
                      <DropdownMenuItem
                        destructive
                        disabled={isBusy}
                        onClick={() => {
                          setDeleteAdminReason('');
                          setIsDeleteModalOpen(true);
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                        <span>Xóa đợt xét tuyển</span>
                      </DropdownMenuItem>
                    )}
                  </>
                )}

                <DropdownMenuSeparator />
              </>
            )}

            <DropdownMenuItem
              onClick={() => router.push(`/dashboard/admission-cycles/${cycle.id}`)}
            >
              <Eye className="size-4 text-slate-500" aria-hidden="true" />
              <span>Xem chi tiết đợt</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => router.push(`/dashboard/admission-cycles/${cycle.id}/applications`)}
            >
              <Users className="size-4 text-slate-500" aria-hidden="true" />
              <span>Xem danh sách hồ sơ</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* CONFIRM START CYCLE */}
      <ConfirmationModal
        isOpen={statusTargetModal === 'IN_PROGRESS'}
        onClose={() => setStatusTargetModal(null)}
        onConfirm={() => statusMutation.mutate({ status: 'IN_PROGRESS' })}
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
        onConfirm={() => statusMutation.mutate({ status: 'ENDED' })}
        isLoading={statusMutation.isPending || endSummaryQuery.isLoading}
        confirmDisabled={Boolean(endSummaryQuery.isLoading)}
        icon={<StopCircle className="size-5.5 stroke-[2]" />}
        title="Kết thúc đợt xét tuyển"
        confirmText="Kết thúc đợt"
        cancelText="Hủy"
      >
        <div className="pt-1 text-left text-sm text-slate-600 dark:text-slate-400">
          {endSummaryQuery.isLoading && (
            <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
              <LoaderCircle className="size-4 animate-spin" />
              <span>Đang kiểm tra số liệu hồ sơ...</span>
            </div>
          )}
          {!endSummaryQuery.isLoading && endSummaryQuery.data && (
            <div className="space-y-2 leading-relaxed">
              {endSummaryQuery.data.pendingCount > 0 ? (
                <>
                  <p>
                    {(() => {
                      const { pendingCount, submittedPendingCount, unsubmittedCount } =
                        endSummaryQuery.data;
                      const unsubmitted = unsubmittedCount ?? 0;
                      const submittedPending =
                        submittedPendingCount ??
                        (unsubmitted > 0 ? pendingCount - unsubmitted : pendingCount);

                      if (submittedPending === 0 && unsubmitted > 0) {
                        return (
                          <>
                            Tất cả hồ sơ đã nộp đều đã duyệt xong, nhưng còn{' '}
                            <strong className="font-semibold text-amber-600 dark:text-amber-400">
                              {unsubmitted} sinh viên chưa nộp hồ sơ
                            </strong>
                            . Khi kết thúc sớm, sinh viên chưa nộp sẽ tự động nhận kết quả{' '}
                            <strong className="font-semibold text-slate-900 dark:text-slate-100">
                              Không đạt
                            </strong>
                            .
                          </>
                        );
                      }

                      if (submittedPending > 0 && unsubmitted > 0) {
                        return (
                          <>
                            Còn{' '}
                            <strong className="font-semibold text-amber-600 dark:text-amber-400">
                              {submittedPending} hồ sơ chưa duyệt
                            </strong>{' '}
                            và{' '}
                            <strong className="font-semibold text-amber-600 dark:text-amber-400">
                              {unsubmitted} sinh viên chưa nộp hồ sơ
                            </strong>
                            . Khi kết thúc sớm, các hồ sơ này sẽ tự động chuyển thành{' '}
                            <strong className="font-semibold text-slate-900 dark:text-slate-100">
                              Không đạt
                            </strong>
                            .
                          </>
                        );
                      }

                      return (
                        <>
                          Còn{' '}
                          <strong className="font-semibold text-amber-600 dark:text-amber-400">
                            {pendingCount} hồ sơ
                          </strong>{' '}
                          chưa duyệt. Khi kết thúc sớm, các hồ sơ này sẽ tự động chuyển thành{' '}
                          <strong className="font-semibold text-slate-900 dark:text-slate-100">
                            Không đạt
                          </strong>
                          .
                        </>
                      );
                    })()}
                  </p>
                  <p className="text-xs text-slate-500">
                    Bạn có thể mở lại đợt xét tuyển bất cứ lúc nào nếu cần gia hạn.
                  </p>
                </>
              ) : (
                <>
                  <p>Hệ thống sẽ đóng tiếp nhận và xử lý hồ sơ cho đợt này.</p>
                  <p className="text-xs text-slate-500">
                    Bạn có thể mở lại đợt xét tuyển bất cứ lúc nào nếu cần gia hạn.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </ConfirmationModal>

      {/* REOPEN CYCLE MODAL */}
      <ReopenCycleModal
        cycle={cycle}
        isOpen={isReopenModalOpen}
        onClose={() => setIsReopenModalOpen(false)}
        isLoading={statusMutation.isPending}
        onConfirm={(newAppEnd) => {
          statusMutation.mutate({
            status: 'IN_PROGRESS',
            applicationEndAt: newAppEnd,
          });
        }}
      />

      {/* CONFIRM DELETE CYCLE */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteAdminReason('');
        }}
        onConfirm={() => {
          if (isSystemAdmin && !deleteAdminReason.trim()) {
            notification.error('Quản trị viên hệ thống phải nhập lý do thực hiện.');
            return;
          }
          deleteMutation.mutate(deleteAdminReason.trim() || undefined);
        }}
        isLoading={deleteMutation.isPending}
        confirmDisabled={isSystemAdmin && !deleteAdminReason.trim()}
        title="Xác nhận xóa đợt xét tuyển"
        description={`Bạn có chắc chắn muốn xóa đợt "${cycle.name}"? Đợt sẽ được ẩn khỏi danh sách và bảo toàn dữ liệu lịch sử.`}
        confirmText="Xóa đợt"
        cancelText="Hủy"
        variant="danger"
      >
        {isSystemAdmin && (
          <div className="space-y-2 pt-2">
            <label
              htmlFor={`delete-reason-${cycle.id}`}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Lý do thực hiện <span className="text-rose-500">*</span>
            </label>
            <textarea
              id={`delete-reason-${cycle.id}`}
              value={deleteAdminReason}
              onChange={(e) => setDeleteAdminReason(e.target.value)}
              placeholder="Nhập lý do xóa đợt xét tuyển..."
              rows={3}
              className="focus:border-accent w-full rounded-lg border border-slate-300 p-2 text-xs focus:outline-none dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        )}
      </ConfirmationModal>
    </>
  );
}
