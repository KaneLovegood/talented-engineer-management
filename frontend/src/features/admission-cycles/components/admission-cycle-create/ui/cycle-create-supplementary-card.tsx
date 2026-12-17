'use client';

import { RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import type { CycleApplicationSummary } from '@/features/admission-cycles/types/admission-cycle.types';

interface CycleCreateSupplementaryCardProps {
  candidates: CycleApplicationSummary[];
  isError: boolean;
  isPending: boolean;
  onRefetch: () => void;
  onSelectionChange: (updater: (prev: string[]) => string[]) => void;
  selectedEnrollmentIds: string[];
}

/**
 * Concept G F-pattern band for selecting supplementary roster students
 * when creating a follow-up cycle from an ended promotion/completion cycle.
 */
export function CycleCreateSupplementaryCard({
  candidates,
  isError,
  isPending,
  onRefetch,
  onSelectionChange,
  selectedEnrollmentIds,
}: CycleCreateSupplementaryCardProps) {
  const allIds = candidates
    .map((app) => app.enrollmentId)
    .filter((id): id is string => Boolean(id));
  const isAllSelected = allIds.length > 0 && selectedEnrollmentIds.length === allIds.length;

  return (
    <CycleFormBand
      title="Sinh viên xét bổ sung"
      caption="Chọn sinh viên không đạt ở đợt trước."
      required
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="bg-drive-blue-container text-drive-blue-on-container inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums dark:bg-blue-950/70 dark:text-blue-200">
            Đã chọn {selectedEnrollmentIds.length}/{allIds.length}
          </span>
          {allIds.length > 0 && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              className="min-h-7 px-2.5 text-xs"
              onClick={() => onSelectionChange(() => (isAllSelected ? [] : allIds))}
            >
              {isAllSelected ? 'Bỏ chọn hết' : 'Chọn tất cả'}
            </Button>
          )}
        </div>
      }
    >
      {isPending && (
        <div className="bg-drive-card/65 flex items-center gap-2 rounded-xl px-4 py-3 text-xs text-slate-600 dark:bg-neutral-800/60 dark:text-neutral-300">
          <RefreshCw className="text-drive-blue size-3.5 animate-spin" />
          <span>Đang tải danh sách sinh viên...</span>
        </div>
      )}

      {isError && (
        <DismissibleNotice
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span>Không thể tải danh sách sinh viên từ đợt trước.</span>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            className="min-h-7.5 px-3 text-xs"
            onClick={onRefetch}
          >
            Tải lại
          </Button>
        </DismissibleNotice>
      )}

      {!isPending && !isError && candidates.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-center text-xs text-slate-500 dark:border-neutral-700 dark:text-neutral-400">
          Không có sinh viên cần xét bổ sung.
        </p>
      )}

      {candidates.length > 0 && (
        <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2 lg:grid-cols-3">
          {candidates.map((app) => {
            const enrollmentId = app.enrollmentId;
            if (!enrollmentId) {
              return null;
            }
            const checked = selectedEnrollmentIds.includes(enrollmentId);
            return (
              <label
                key={app.id}
                className="bg-drive-card/60 flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 px-3 py-2.5 text-xs transition-colors hover:border-slate-300 hover:bg-white dark:border-neutral-800 dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) =>
                    onSelectionChange((ids) =>
                      event.target.checked
                        ? [...ids, enrollmentId]
                        : ids.filter((id) => id !== enrollmentId),
                    )
                  }
                  className="text-drive-blue focus:ring-drive-blue size-4 rounded border-slate-300 dark:border-neutral-600"
                />
                <span className="min-w-0 truncate text-slate-800 dark:text-neutral-100">
                  <strong className="font-semibold tabular-nums">{app.studentCode}</strong> —{' '}
                  {app.studentName}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </CycleFormBand>
  );
}
