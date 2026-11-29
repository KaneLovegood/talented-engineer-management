'use client';

import { AlertTriangle, Layers, LoaderCircle, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { ActiveEditImpactResponse } from '@/features/scoring/types/scoring.types';

export interface ActiveEditUnlockModalProps {
  errorMessage?: string | null;
  impact: ActiveEditImpactResponse | null;
  isLoading: boolean;
  isOpen: boolean;
  isUnlocking: boolean;
  onClose: () => void;
  onConfirmUnlock: () => void;
  onFallbackClone: () => void;
  ruleSetName: string;
  versionNumber: number;
}

export function ActiveEditUnlockModal({
  errorMessage,
  impact,
  isLoading,
  isOpen,
  isUnlocking,
  onClose,
  onConfirmUnlock,
  onFallbackClone,
  ruleSetName,
  versionNumber,
}: ActiveEditUnlockModalProps) {
  const [confirmedVersionKey, setConfirmedVersionKey] = useState<string | null>(null);
  const currentVersionKey = `${impact?.versionId ?? 'none'}:${versionNumber}`;
  const isConfirmed = Boolean(impact?.canUnlock) && confirmedVersionKey === currentVersionKey;

  const isBlocked = !isLoading && Boolean(impact) && !impact?.canUnlock;
  const isUnlockable = !isLoading && Boolean(impact?.canUnlock);

  const handleClose = () => {
    setConfirmedVersionKey(null);
    onClose();
  };

  const handleConfirm = () => {
    if (isBlocked) {
      setConfirmedVersionKey(null);
      onFallbackClone();
      return;
    }
    if (isUnlockable && isConfirmed) {
      setConfirmedVersionKey(null);
      onConfirmUnlock();
    }
  };

  let title = `Chỉnh sửa bộ tiêu chí “${ruleSetName}” (v${versionNumber})`;
  let description = 'Đang kiểm tra các đợt đánh giá đang sử dụng phiên bản này...';
  let confirmText = 'Đang kiểm tra...';
  let variant: 'warning' | 'info' = 'warning';

  if (errorMessage) {
    title = 'Không thể kiểm tra mức độ ảnh hưởng';
    description = errorMessage;
    confirmText = 'Đóng';
  } else if (isBlocked) {
    title = 'Không thể mở khóa chỉnh sửa trực tiếp';
    description = `Phiên bản v${versionNumber} của “${ruleSetName}” đang vướng điều kiện khóa cứng ở đợt đang diễn ra. Bạn có thể tạo phiên bản mới để giữ nguyên dữ liệu đợt hiện tại.`;
    confirmText = 'Tạo phiên bản mới';
  } else if (isUnlockable) {
    title = 'Mở khóa chỉnh sửa bộ tiêu chí đang áp dụng?';
    description = `Phiên bản v${versionNumber} của “${ruleSetName}” hiện đang gắn với ${impact?.affectedCycles.length ?? 0} đợt chưa kết thúc.`;
    confirmText = 'Mở khóa để chỉnh sửa';
  } else {
    variant = 'info';
  }

  return (
    <ConfirmationModal
      isOpen={isOpen}
      onClose={handleClose}
      variant={variant}
      maxWidth="lg"
      closeOnBackdropClick={!isUnlocking}
      title={title}
      description={description}
      cancelText="Hủy"
      confirmText={confirmText}
      showCancel={!errorMessage}
      isLoading={isUnlocking}
      confirmDisabled={
        isLoading || isUnlocking || (!errorMessage && !isBlocked && (!isUnlockable || !isConfirmed))
      }
      onConfirm={errorMessage ? handleClose : handleConfirm}
    >
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 py-6 text-xs text-slate-600 dark:bg-neutral-800/60 dark:text-neutral-300">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          <span>Đang kiểm tra tác động lên các đợt và hồ sơ...</span>
        </div>
      ) : null}

      {isBlocked && impact ? (
        <div className="space-y-3">
          {impact.blockers.length > 0 ? (
            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
                <span>Lý do không thể chỉnh sửa trực tiếp</span>
              </div>
              <ul className="list-disc space-y-1 pl-4">
                {impact.blockers.map((blocker) => (
                  <li key={blocker.code}>{blocker.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="max-h-56 divide-y divide-slate-200/70 overflow-y-auto rounded-2xl border border-slate-200/80 dark:divide-neutral-800 dark:border-neutral-800">
            {impact.affectedCycles.map((cycle) => (
              <div key={cycle.cycleId} className="space-y-1 p-3 text-xs">
                <div className="flex items-center justify-between gap-2 font-medium text-slate-900 dark:text-neutral-100">
                  <span>{cycle.cycleName}</span>
                  <span className="text-slate-500 dark:text-neutral-400">
                    {cycle.programCode} • {cycle.totalApplicationCount} hồ sơ
                  </span>
                </div>
                {cycle.blockerReasons.length > 0 ? (
                  <ul className="list-disc space-y-0.5 pl-4 text-rose-700 dark:text-rose-300">
                    {cycle.blockerReasons.map((reason) => (
                      <li key={reason.code}>{reason.message}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {isUnlockable && impact ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
              <span>Thao tác này sẽ tạm ngưng đợt và làm mới dữ liệu xét duyệt</span>
            </div>
            <ul className="list-disc space-y-1 pl-4 leading-relaxed">
              <li>
                Tạm ngưng tiếp nhận hồ sơ tại {impact.affectedCycles.length} đợt đang dùng và tạm vô
                hiệu bộ tiêu chí cho tới khi bạn bấm hoàn tất.
              </li>
              <li>
                Xóa toàn bộ {impact.totalApplications} hồ sơ đã tạo (trong đó{' '}
                {impact.totalSubmittedApplications} hồ sơ đã nộp), giữ nguyên thành tích trong kho
                thành tích và gửi thông báo để thí sinh nộp lại.
              </li>
              <li>
                Đặt lại danh sách đề xuất và lịch sử xét duyệt của các đợt trên về trạng thái nháp.
              </li>
            </ul>
          </div>

          {impact.affectedCycles.length > 0 ? (
            <div className="max-h-48 divide-y divide-slate-200/70 overflow-y-auto rounded-2xl border border-slate-200/80 dark:divide-neutral-800 dark:border-neutral-800">
              {impact.affectedCycles.map((cycle) => (
                <div
                  key={cycle.cycleId}
                  className="flex items-center justify-between gap-2 p-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900 dark:text-neutral-100">
                      {cycle.cycleName}
                    </div>
                    <div className="flex items-center gap-1 text-slate-500 dark:text-neutral-400">
                      <Layers className="size-3 shrink-0" aria-hidden="true" />
                      <span>
                        {cycle.programCode} ({cycle.cycleStatus})
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 font-medium text-slate-700 dark:text-neutral-300">
                    {cycle.submittedApplicationCount}/{cycle.totalApplicationCount} hồ sơ đã nộp
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700 dark:border-neutral-800 dark:bg-neutral-800/40 dark:text-neutral-200">
            <input
              type="checkbox"
              checked={isConfirmed}
              onChange={(event) =>
                setConfirmedVersionKey(event.target.checked ? currentVersionKey : null)
              }
              className="mt-0.5 size-4 shrink-0 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            <span>
              Tôi hiểu rằng toàn bộ hồ sơ đã nộp trong các đợt bị ảnh hưởng sẽ bị xóa, đề xuất được
              đưa về nháp và thí sinh sẽ nhận thông báo nộp lại.
            </span>
          </label>
        </div>
      ) : null}
    </ConfirmationModal>
  );
}
