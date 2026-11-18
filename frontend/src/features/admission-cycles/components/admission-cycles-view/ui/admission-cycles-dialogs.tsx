'use client';

import { ArrowRight, Calendar, Play, StopCircle, Trash2 } from 'lucide-react';
import React from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { cycleCloseDescription } from '@/features/admission-cycles/lib/cycle-close-description';
import {
  type AdmissionCycle,
  REVIEW_CYCLE_TYPE_LABELS,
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
  const typeLabel = REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type;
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
  const {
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
        isLoading={statusMutation.isPending || endSummaryQuery.isLoading}
        confirmDisabled={
          !endSummaryQuery.data || endSummaryQuery.isFetching || endSummaryQuery.isError
        }
        variant="warning"
        icon={<StopCircle className="size-5 stroke-[2]" />}
        title="Kết thúc đợt xét tuyển"
        description="Hành động này sẽ chốt toàn bộ kết quả xét duyệt và đóng cổng tiếp nhận hồ sơ của đợt."
        confirmText="Kết thúc đợt"
        cancelText="Hủy"
      >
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
          extraSection={
            <div className="mt-3 border-t border-slate-200/70 pt-2.5 dark:border-neutral-800">
              <p className="leading-relaxed text-slate-600 dark:text-neutral-300">
                {endSummaryQuery.isLoading || endSummaryQuery.isFetching
                  ? 'Đang tổng hợp số liệu hồ sơ của đợt...'
                  : cycleCloseDescription(endSummaryQuery.data, targetCycle.type)}
              </p>
            </div>
          }
        />
      </ConfirmationModal>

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
        variant="danger"
        icon={<Trash2 className="size-5 stroke-[2]" />}
        title="Xác nhận xóa đợt xét tuyển"
        description="Đợt xét tuyển sẽ được ẩn khỏi danh sách quản lý và bảo toàn dữ liệu lịch sử trong hệ thống."
        confirmText="Xóa đợt"
        cancelText="Hủy"
      >
        <div className="space-y-3">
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

          {isSystemAdmin && (
            <div className="space-y-1.5 pt-1">
              <label
                htmlFor={`delete-reason-${targetCycle.id}`}
                className="block text-xs font-semibold text-slate-700 dark:text-neutral-300"
              >
                Lý do thực hiện <span className="text-rose-500">*</span>
              </label>
              <textarea
                id={`delete-reason-${targetCycle.id}`}
                value={deleteAdminReason}
                onChange={(e) => setDeleteAdminReason(e.target.value)}
                placeholder="Nhập lý do xóa đợt xét tuyển..."
                rows={3}
                className="focus:border-accent focus:ring-accent/20 w-full rounded-xl border border-slate-300/80 bg-white p-3 text-xs text-slate-900 transition-colors outline-none placeholder:text-slate-400 focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              />
            </div>
          )}
        </div>
      </ConfirmationModal>
    </>
  );
}
