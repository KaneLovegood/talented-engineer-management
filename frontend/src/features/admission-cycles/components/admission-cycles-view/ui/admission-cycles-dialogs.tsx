'use client';

import { StopCircle } from 'lucide-react';
import React from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { cycleCloseDescription } from '@/features/admission-cycles/lib/cycle-close-description';
import { notification } from '@/lib/notification';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';

interface AdmissionCyclesDialogsProps {
  vm: AdmissionCyclesViewModel;
}

export function AdmissionCyclesDialogs({ vm }: AdmissionCyclesDialogsProps) {
  const {
    deleteAdminReason,
    deleteMutation,
    endSummaryQuery,
    isDeleteModalOpen,
    isSystemAdmin,
    setDeleteAdminReason,
    setIsDeleteModalOpen,
    setStatusTargetModal,
    setTargetCycle,
    statusMutation,
    statusTargetModal,
    targetCycle,
  } = vm;

  if (!targetCycle) {
    return null;
  }

  return (
    <>
      {/* CONFIRM START CYCLE */}
      <ConfirmationModal
        isOpen={statusTargetModal === 'IN_PROGRESS'}
        onClose={() => {
          setStatusTargetModal(null);
          setTargetCycle(null);
        }}
        onConfirm={() =>
          statusMutation.mutate({
            cycleId: targetCycle.id,
            status: 'IN_PROGRESS',
          })
        }
        isLoading={statusMutation.isPending}
        title="Xác nhận bắt đầu đợt xét tuyển"
        description={`Bạn có chắc chắn muốn chuyển đợt "${targetCycle.name}" sang trạng thái "Đang diễn ra"? Sinh viên sẽ có thể nộp hồ sơ vào đợt này.`}
        confirmText="Bắt đầu đợt"
        cancelText="Hủy"
      />

      {/* CONFIRM END CYCLE */}
      <ConfirmationModal
        isOpen={statusTargetModal === 'ENDED'}
        onClose={() => {
          setStatusTargetModal(null);
          setTargetCycle(null);
        }}
        onConfirm={() =>
          statusMutation.mutate({
            cycleId: targetCycle.id,
            status: 'ENDED',
          })
        }
        isLoading={statusMutation.isPending || endSummaryQuery.isLoading}
        confirmDisabled={
          !endSummaryQuery.data || endSummaryQuery.isFetching || endSummaryQuery.isError
        }
        icon={<StopCircle className="size-5.5 stroke-[2]" />}
        title="Kết thúc đợt xét tuyển"
        confirmText="Kết thúc đợt"
        cancelText="Hủy"
        description={cycleCloseDescription(endSummaryQuery.data)}
      />

      {/* CONFIRM DELETE CYCLE */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteAdminReason('');
          setTargetCycle(null);
        }}
        onConfirm={() => {
          if (isSystemAdmin && !deleteAdminReason.trim()) {
            notification.error('Quản trị viên hệ thống phải nhập lý do thực hiện.');
            return;
          }
          deleteMutation.mutate({
            cycleId: targetCycle.id,
            reason: deleteAdminReason.trim() || undefined,
          });
        }}
        isLoading={deleteMutation.isPending}
        confirmDisabled={isSystemAdmin && !deleteAdminReason.trim()}
        title="Xác nhận xóa đợt xét tuyển"
        description={`Bạn có chắc chắn muốn xóa đợt "${targetCycle.name}"? Đợt sẽ được ẩn khỏi danh sách và bảo toàn dữ liệu lịch sử.`}
        confirmText="Xóa đợt"
        cancelText="Hủy"
        variant="danger"
      >
        {isSystemAdmin && (
          <div className="space-y-2 pt-2">
            <label
              htmlFor={`delete-reason-${targetCycle.id}`}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Lý do thực hiện <span className="text-rose-500">*</span>
            </label>
            <textarea
              id={`delete-reason-${targetCycle.id}`}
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
