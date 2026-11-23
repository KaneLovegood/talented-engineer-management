'use client';

import { ArrowRight, Check, StopCircle, Trash2 } from 'lucide-react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { ADMISSION_CYCLE_STATUS_LABELS } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { CycleEndSummaryPanel } from '@/features/admission-cycles/components/cycle-end-summary-panel';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

interface CycleDetailModalsProps {
  vm: AdmissionCycleDetailVM;
}

function DeleteCycleFlowStepper({ activeStep }: { activeStep: 1 | 2 }) {
  return (
    <div
      aria-label={`Bước ${activeStep} trên 2`}
      className="flex flex-wrap items-center gap-2 text-xs font-semibold"
    >
      <span
        className={
          activeStep === 1
            ? 'inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
            : 'inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300'
        }
      >
        {activeStep === 2 ? (
          <Check className="size-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <span className="grid size-4 place-items-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
            1
          </span>
        )}
        <span>{activeStep === 2 ? 'Đã dừng đợt' : 'Bước 1: Dừng đợt'}</span>
      </span>

      <ArrowRight className="size-3.5 text-slate-400 dark:text-neutral-500" aria-hidden="true" />

      <span
        className={
          activeStep === 2
            ? 'inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
            : 'inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-100/80 px-2.5 py-1 text-slate-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400'
        }
      >
        <span
          className={
            activeStep === 2
              ? 'grid size-4 place-items-center rounded-full bg-rose-600 text-[10px] font-bold text-white'
              : 'grid size-4 place-items-center rounded-full bg-slate-300 text-[10px] font-bold text-slate-700 dark:bg-neutral-700 dark:text-neutral-200'
          }
        >
          2
        </span>
        <span>Bước 2: Xóa đợt</span>
      </span>
    </div>
  );
}

export function CycleDetailModals({ vm }: CycleDetailModalsProps) {
  const {
    applicationCount,
    cycle,
    deleteAdminReason,
    deleteFlowMode,
    deleteMutation,
    editMutation,
    endSummaryQuery,
    isDeleteModalOpen,
    isDraftStartPast,
    isEndModalOpen,
    isSystemAdmin,
    pendingEditPayload,
    setDeleteAdminReason,
    setDeleteFlowMode,
    setIsDeleteModalOpen,
    setIsEndModalOpen,
    setPendingEditPayload,
    setStatusTarget,
    statusMutation,
    statusTarget,
  } = vm;

  if (!cycle) {
    return null;
  }

  const isEndBeforeDelete = deleteFlowMode === 'end-before-delete';
  const isDeleteAfterEnd = deleteFlowMode === 'delete-after-end';

  return (
    <>
      {/* STATUS CHANGE CONFIRMATION MODAL */}
      <ConfirmationModal
        isOpen={Boolean(statusTarget)}
        onClose={() => {
          setStatusTarget(null);
          setPendingEditPayload(null);
        }}
        onConfirm={() => {
          if (pendingEditPayload) {
            const payload = pendingEditPayload;
            setPendingEditPayload(null);
            setStatusTarget(null);
            editMutation.mutate(payload);
            return;
          }
          if (statusTarget) {
            statusMutation.mutate({ status: statusTarget });
          }
        }}
        isLoading={statusMutation.isPending || editMutation.isPending}
        title="Xác nhận chuyển trạng thái đợt xét duyệt"
        description={
          pendingEditPayload
            ? `Trạng thái: ${ADMISSION_CYCLE_STATUS_LABELS[cycle.status]} → ${ADMISSION_CYCLE_STATUS_LABELS[statusTarget!]}. Các thay đổi khác của đợt cũng sẽ được lưu cùng lúc.`
            : statusTarget === 'IN_PROGRESS' && isDraftStartPast
              ? `Thời gian bắt đầu dự kiến của đợt đã qua (${formatDateTime(cycle.applicationStartAt)}). Bạn có chắc chắn muốn kích hoạt bắt đầu đợt ngay bây giờ không? Khung thời gian có thể cần được cập nhật lại.`
              : `Bạn có chắc chắn muốn chuyển trạng thái đợt xét tuyển sang "${ADMISSION_CYCLE_STATUS_LABELS[statusTarget!] || statusTarget}"?`
        }
        confirmText={pendingEditPayload ? 'Lưu thay đổi' : 'Xác nhận chuyển'}
        cancelText="Hủy"
      />

      {/* END CYCLE CONFIRMATION MODAL (also serves as Step 1 when deleting an IN_PROGRESS cycle) */}
      <ConfirmationModal
        isOpen={isEndModalOpen}
        onClose={() => {
          setIsEndModalOpen(false);
          setDeleteFlowMode('none');
        }}
        onConfirm={() => {
          statusMutation.mutate({
            continueToDelete: isEndBeforeDelete,
            status: 'ENDED',
          });
        }}
        isLoading={statusMutation.isPending}
        confirmDisabled={
          !endSummaryQuery.data || endSummaryQuery.isFetching || endSummaryQuery.isError
        }
        variant="danger"
        icon={<StopCircle className="size-5 stroke-[2]" />}
        title={isEndBeforeDelete ? 'Dừng đợt trước khi xóa' : 'Kết thúc đợt xét tuyển'}
        description={
          isEndBeforeDelete
            ? `Đợt "${cycle.name}" đang diễn ra. Hãy xác nhận dừng đợt và đóng cổng tiếp nhận hồ sơ trước khi chuyển sang bước xóa đợt.`
            : `Đóng cổng tiếp nhận hồ sơ và chốt kết quả cho "${cycle.name}".`
        }
        confirmText={isEndBeforeDelete ? 'Dừng đợt & tiếp tục' : 'Kết thúc đợt'}
        cancelText="Hủy"
      >
        <div className="space-y-3">
          {isEndBeforeDelete && <DeleteCycleFlowStepper activeStep={1} />}
          <CycleEndSummaryPanel
            summary={endSummaryQuery.data}
            isLoading={endSummaryQuery.isLoading || endSummaryQuery.isFetching}
            isError={endSummaryQuery.isError}
          />
        </div>
      </ConfirmationModal>

      {/* DELETE CYCLE CONFIRMATION MODAL (Step 2 after stopping IN_PROGRESS, or direct for DRAFT/ENDED) */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteFlowMode('none');
        }}
        onConfirm={() => {
          if (isSystemAdmin && !deleteAdminReason.trim()) {
            notification.error('Vui lòng nhập lý do xóa đợt xét tuyển.');
            return;
          }
          deleteMutation.mutate(deleteAdminReason.trim() || undefined);
        }}
        isLoading={deleteMutation.isPending}
        confirmDisabled={isSystemAdmin && !deleteAdminReason.trim()}
        variant="danger"
        icon={<Trash2 className="size-5 stroke-[2]" />}
        title="Xác nhận xóa đợt xét tuyển"
        description={`Bạn có chắc chắn muốn xóa đợt "${cycle.name}"? Đợt sẽ được ẩn khỏi giao diện và bảo toàn dữ liệu lịch sử.`}
        confirmText="Xóa đợt xét tuyển"
        cancelText="Hủy"
      >
        <div className="space-y-3 pt-1">
          {isDeleteAfterEnd && <DeleteCycleFlowStepper activeStep={2} />}

          <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4 text-xs text-slate-700 dark:border-neutral-800 dark:bg-neutral-950/50 dark:text-neutral-300">
            <p className="font-semibold text-slate-800 dark:text-neutral-100">
              {applicationCount > 0
                ? `Đợt xét tuyển này hiện có ${applicationCount} hồ sơ sẽ bị xóa cùng với đợt.`
                : 'Đợt xét tuyển này hiện chưa có hồ sơ nào.'}
            </p>
            <p className="mt-1 leading-relaxed text-slate-600 dark:text-neutral-400">
              Thành tích gốc và minh chứng của sinh viên vẫn được bảo lưu an toàn trong hệ thống,
              nhưng sinh viên sẽ phải nộp lại hồ sơ mới nếu tham gia xét tuyển đợt khác.
            </p>
          </div>

          {isSystemAdmin && (
            <div className="space-y-1.5">
              <label
                htmlFor="delete-cycle-admin-reason"
                className="block text-xs font-semibold text-slate-700 dark:text-neutral-300"
              >
                Lý do xóa (bắt buộc đối với Quản trị hệ thống){' '}
                <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="delete-cycle-admin-reason"
                rows={3}
                value={deleteAdminReason}
                onChange={(e) => setDeleteAdminReason(e.target.value)}
                placeholder="Nhập lý do xóa đợt xét tuyển..."
                className="focus:border-accent focus:ring-accent/20 w-full rounded-xl border border-slate-300/80 bg-white p-3 text-xs text-slate-900 transition-colors outline-none placeholder:text-slate-400 focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              />
            </div>
          )}
        </div>
      </ConfirmationModal>
    </>
  );
}
