'use client';

import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type { PausedCycleReopenCandidate } from '@/features/scoring/types/scoring.types';

export interface ActiveEditCompleteModalProps {
  isOpen: boolean;
  isReopening: boolean;
  onClose: () => void;
  onConfirmReopen: (cycleIds: string[]) => void;
  pausedCycles: PausedCycleReopenCandidate[];
  ruleSetName: string;
}

export function ActiveEditCompleteModal({
  isOpen,
  isReopening,
  onClose,
  onConfirmReopen,
  pausedCycles,
  ruleSetName,
}: ActiveEditCompleteModalProps) {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const selectedIds = useMemo(
    () =>
      pausedCycles
        .filter((cycle) => {
          if (!cycle.canReopen) {
            return false;
          }
          if (cycle.cycleId in overrides) {
            return overrides[cycle.cycleId];
          }
          return cycle.wasInProgress;
        })
        .map((cycle) => cycle.cycleId),
    [overrides, pausedCycles],
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleCycle = (cycle: PausedCycleReopenCandidate, checked: boolean) => {
    if (!cycle.canReopen) {
      return;
    }
    setOverrides((prev) => ({
      ...prev,
      [cycle.cycleId]: checked,
    }));
  };

  return (
    <ConfirmationModal
      isOpen={isOpen}
      onClose={onClose}
      variant="success"
      maxWidth="lg"
      closeOnBackdropClick={!isReopening}
      title="Hoàn tất cập nhật bộ tiêu chí"
      description={
        <>
          Bộ tiêu chí <strong>“{ruleSetName}”</strong> đã được kích hoạt lại và đồng bộ cấu trúc mới
          xuống các đợt liên kết. Chọn các đợt bạn muốn mở lại tiếp nhận hồ sơ ngay bây giờ:
        </>
      }
      cancelText="Giữ tạm ngưng"
      confirmText="Mở lại các đợt đã chọn"
      isLoading={isReopening}
      confirmDisabled={isReopening || selectedIds.length === 0}
      onConfirm={() => onConfirmReopen(selectedIds)}
    >
      <div className="max-h-64 divide-y divide-slate-200/70 overflow-y-auto rounded-2xl border border-slate-200/80 dark:divide-neutral-800 dark:border-neutral-800">
        {pausedCycles.map((cycle) => {
          const isChecked = selectedSet.has(cycle.cycleId);
          return (
            <label
              key={cycle.cycleId}
              className={`flex items-start gap-3 p-3 text-xs transition-colors ${
                cycle.canReopen
                  ? 'cursor-pointer hover:bg-slate-50/80 dark:hover:bg-neutral-800/50'
                  : 'cursor-not-allowed bg-slate-50/70 opacity-75 dark:bg-neutral-900/40'
              }`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                disabled={!cycle.canReopen || isReopening}
                onChange={(event) => toggleCycle(cycle, event.target.checked)}
                className="mt-0.5 size-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-50"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-900 dark:text-neutral-100">
                    {cycle.cycleName}
                  </span>
                  {cycle.canReopen ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>Có thể mở lại</span>
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 text-amber-700 dark:text-amber-400">
                      <CalendarClock className="size-3.5" aria-hidden="true" />
                      <span>Chưa thể mở lại</span>
                    </span>
                  )}
                </div>
                <div className="text-slate-500 dark:text-neutral-400">
                  Trạng thái đợt: {cycle.cycleStatus}
                  {cycle.cannotReopenReason ? ` • ${cycle.cannotReopenReason}` : ''}
                </div>
              </div>
            </label>
          );
        })}
      </div>
    </ConfirmationModal>
  );
}
