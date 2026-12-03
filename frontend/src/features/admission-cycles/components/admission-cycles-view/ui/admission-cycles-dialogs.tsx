'use client';

import { ArrowRight, Calendar, Play, StopCircle, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Textarea } from '@/components/ui/textarea';
import { CycleEndSummaryPanel } from '@/features/admission-cycles/components/cycle-end-summary-panel';
import { PromotionDeleteOptions } from '@/features/admission-cycles/components/shared/promotion-delete-options';
import {
  type AdmissionCycle,
  getReviewCycleTypeLabel,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProgramSummary } from '@/features/programs/types/programs.types';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';
import { formatCohortLabel, getCycleStatusMeta } from '../lib/admission-cycles-view-constants';

interface AdmissionCyclesDialogsProps {
  vm: AdmissionCyclesViewModel;
}

interface CycleDialogSummaryCardProps {
  cycle: AdmissionCycle;
  extraSection?: React.ReactNode;
  program?: ProgramSummary;
  statusBadge: React.ReactNode;
}

function CycleDialogSummaryCard({
  cycle,
  extraSection,
  program,
  statusBadge,
}: CycleDialogSummaryCardProps) {
  const cohortLabel = formatCohortLabel(program?.entryCohortCode);
  const typeLabel = getReviewCycleTypeLabel(cycle.type);
  const isSupplementary = cycle.roundNumber > 1;

  return (
    <div className="mt-1 rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4 text-xs sm:p-4.5 dark:border-neutral-800 dark:bg-neutral-950/50">
      {/* Header Row: Tên đợt + Huy hiệu trạng thái */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-slate-200/70 pb-3 dark:border-neutral-800">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-neutral-500">
            Đợt xét tuyển
          </span>
          <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-neutral-100">
            {cycle.name}
          </p>
        </div>
        <div className="shrink-0">{statusBadge}</div>
      </div>

      {/* Lưới 2 cột thông tin đợt */}
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:gap-x-6">
        <div className="min-w-0">
          <span className="text-slate-500 dark:text-neutral-400">Chương trình</span>
          <p className="mt-0.5 truncate font-mono font-semibold text-slate-900 dark:text-neutral-100">
            {program?.code ?? '—'}
          </p>
          {program?.majorName && (
            <p className="truncate text-[11px] text-slate-500 dark:text-neutral-400">
              {program.majorName}
            </p>
          )}
        </div>

        <div className="min-w-0">
          <span className="text-slate-500 dark:text-neutral-400">Khóa & Năm học</span>
          <p className="mt-0.5 font-semibold text-slate-900 dark:text-neutral-100">{cohortLabel}</p>
          {cycle.academicYear && (
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">{cycle.academicYear}</p>
          )}
        </div>

        <div className="min-w-0">
          <span className="text-slate-500 dark:text-neutral-400">Loại đợt</span>
          <p className="mt-0.5 font-semibold text-slate-900 dark:text-neutral-100">
            {typeLabel} • Đợt {cycle.roundNumber}
            {isSupplementary ? ' (Bổ sung)' : ''}
          </p>
        </div>

        <div className="min-w-0">
          <span className="text-slate-500 dark:text-neutral-400">Chỉ tiêu</span>
          <p className="mt-0.5 font-semibold text-slate-900 dark:text-neutral-100">
            {cycle.quota ? `${cycle.quota} sinh viên` : 'Không giới hạn'}
          </p>
        </div>
      </div>

      {/* Hạn nhận hồ sơ */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-slate-600 dark:border-neutral-800 dark:text-neutral-300">
        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-neutral-400">
          <Calendar className="size-3.5" aria-hidden="true" />
          <span>Hạn nhận hồ sơ</span>
        </span>
        <span className="font-semibold text-slate-900 tabular-nums dark:text-neutral-100">
          {formatDateTime(cycle.applicationEndAt)}
        </span>
      </div>

      {extraSection}
    </div>
  );
}

export function AdmissionCyclesDialogs({ vm }: AdmissionCyclesDialogsProps) {
  const [finalizePromotion, setFinalizePromotion] = useState(false);
  const {
    canUpdatePermission,
    deleteAdminReason,
    deleteMutation,
    endSummaryQuery,
    isDeleteModalOpen,
    isSystemAdmin,
    programMap,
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

  const targetProgram = programMap.get(targetCycle.programId);
  const currentStatusMeta = getCycleStatusMeta(targetCycle.status, targetCycle.intakePaused);
  const isOutcomeChoiceType = targetCycle.type === 'PROMOTION' || targetCycle.type === 'ADMISSION';
  const isActiveOutcomeCycle = isOutcomeChoiceType && targetCycle.status === 'IN_PROGRESS';
  const canChooseDeleteOutcome = isActiveOutcomeCycle && canUpdatePermission;
  const finalizeWithDelete = canChooseDeleteOutcome && finalizePromotion;
  const deleteOutcomeTitle =
    targetCycle.type === 'PROMOTION' ? 'Xóa đợt xét lên lớp' : 'Xóa đợt xét đầu vào';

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
        icon={<Play className="size-4.5 fill-current" />}
        title="Xác nhận bắt đầu đợt xét tuyển"
        description="Đợt xét tuyển sẽ được mở công khai. Sinh viên đủ điều kiện có thể bắt đầu nộp hồ sơ trực tuyến vào đợt này."
        confirmText="Bắt đầu đợt"
        cancelText="Hủy"
      >
        <CycleDialogSummaryCard
          cycle={targetCycle}
          program={targetProgram}
          statusBadge={
            <div className="inline-flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <span className="size-1.5 rounded-full bg-amber-500" />
                {currentStatusMeta.label}
              </span>
              <ArrowRight className="size-3 text-slate-400" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                Đang diễn ra
              </span>
            </div>
          }
        />
      </ConfirmationModal>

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
        isLoading={statusMutation.isPending}
        confirmDisabled={
          !endSummaryQuery.data || endSummaryQuery.isFetching || endSummaryQuery.isError
        }
        variant="danger"
        icon={<StopCircle className="size-5 stroke-[2]" />}
        title="Kết thúc đợt xét tuyển"
        description={`Đóng cổng tiếp nhận hồ sơ và chốt kết quả cho "${targetCycle.name}".`}
        confirmText="Kết thúc đợt"
        cancelText="Hủy"
      >
        <div className="space-y-3">
          <CycleDialogSummaryCard
            cycle={targetCycle}
            program={targetProgram}
            statusBadge={
              <div className="inline-flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  {currentStatusMeta.label}
                </span>
                <ArrowRight className="size-3 text-slate-400" aria-hidden="true" />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  <span className="size-1.5 rounded-full bg-slate-400" />
                  Đã kết thúc
                </span>
              </div>
            }
          />
          <CycleEndSummaryPanel
            summary={endSummaryQuery.data}
            isLoading={endSummaryQuery.isLoading || endSummaryQuery.isFetching}
            isError={endSummaryQuery.isError}
          />
        </div>
      </ConfirmationModal>

      {/* CONFIRM DELETE CYCLE */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteAdminReason('');
          setTargetCycle(null);
          setFinalizePromotion(false);
        }}
        onConfirm={() => {
          if (isSystemAdmin && !deleteAdminReason.trim()) {
            notification.error('Quản trị viên hệ thống phải nhập lý do thực hiện.');
            return;
          }
          deleteMutation.mutate(
            {
              cycleId: targetCycle.id,
              finalizePromotion: isActiveOutcomeCycle ? finalizeWithDelete : undefined,
              reason: deleteAdminReason.trim() || undefined,
            },
            { onSuccess: () => setFinalizePromotion(false) },
          );
        }}
        isLoading={deleteMutation.isPending}
        confirmDisabled={isSystemAdmin && !deleteAdminReason.trim()}
        variant="danger"
        icon={<Trash2 className="size-5 stroke-[2]" />}
        title={canChooseDeleteOutcome ? deleteOutcomeTitle : 'Xác nhận xóa đợt xét tuyển'}
        description={
          canChooseDeleteOutcome
            ? 'Đợt sẽ bị xóa khỏi danh sách quản lý. Chọn cách xử lý hồ sơ hiện có trước khi xóa.'
            : isOutcomeChoiceType && targetCycle.status !== 'ENDED'
              ? targetCycle.type === 'PROMOTION'
                ? 'Toàn bộ hồ sơ của đợt sẽ bị hủy. Sinh viên cần nộp hồ sơ mới khi đợt xét lên lớp tiếp theo mở.'
                : 'Toàn bộ hồ sơ của đợt sẽ bị hủy và ẩn khỏi danh sách quản lý.'
              : 'Đợt xét tuyển sẽ được ẩn khỏi danh sách quản lý. Hệ thống giữ dữ liệu lịch sử nếu đợt đã kết thúc.'
        }
        confirmText={
          canChooseDeleteOutcome
            ? finalizeWithDelete
              ? 'Chốt & xóa đợt'
              : 'Hủy kết quả & xóa'
            : 'Xóa đợt'
        }
        cancelText="Hủy"
      >
        <div className="space-y-4">
          {canChooseDeleteOutcome ? (
            <PromotionDeleteOptions
              cycleType={targetCycle.type}
              disabled={deleteMutation.isPending}
              finalizePromotion={finalizePromotion}
              onChange={setFinalizePromotion}
            />
          ) : (
            <CycleDialogSummaryCard
              cycle={targetCycle}
              program={targetProgram}
              statusBadge={
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${currentStatusMeta.badgeClass}`}
                >
                  <span className={`size-1.5 rounded-full ${currentStatusMeta.dotClass}`} />
                  {currentStatusMeta.label}
                </span>
              }
            />
          )}

          {isSystemAdmin && (
            <div className="space-y-1.5">
              <label
                htmlFor={`delete-reason-${targetCycle.id}`}
                className="block text-xs font-semibold text-slate-600 dark:text-neutral-300"
              >
                Lý do xóa{' '}
                <span className="text-danger" aria-hidden="true">
                  *
                </span>
              </label>
              <Textarea
                id={`delete-reason-${targetCycle.id}`}
                value={deleteAdminReason}
                onChange={(e) => setDeleteAdminReason(e.target.value)}
                placeholder="Nhập lý do xóa đợt..."
                rows={2}
                required
                disabled={deleteMutation.isPending}
                className="bg-drive-card/55 focus:border-drive-blue block resize-none rounded-2xl border-slate-200/80 px-3.5 py-2.5 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-800/50 dark:focus:bg-neutral-900"
              />
            </div>
          )}
        </div>
      </ConfirmationModal>
    </>
  );
}
