'use client';

import { RefreshCw, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DriveSurface, IconTile } from '@/components/ui/drive-surface';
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
 * Supplementary roster student selector shown when creating a follow-up cycle
 * from an ended promotion/completion cycle.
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
    <DriveSurface
      as="section"
      aria-label="Sinh viên xét bổ sung"
      className="flex flex-col gap-3 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <IconTile className="size-8.5 rounded-lg">
            <Users className="size-4" />
          </IconTile>
          <div>
            <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
              Sinh viên xét bổ sung <span className="text-rose-500">*</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-neutral-300">
              Chọn sinh viên không đạt ở đợt trước. Sinh viên đã đạt không được xét lại.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="bg-drive-blue-container text-drive-blue-on-container inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums dark:bg-blue-950/70 dark:text-blue-200">
            Đã chọn {selectedEnrollmentIds.length}/{allIds.length}
          </span>
          {allIds.length > 0 && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              className="h-7.5 px-3 text-[11px]"
              onClick={() => onSelectionChange(() => (isAllSelected ? [] : allIds))}
            >
              {isAllSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
            </Button>
          )}
        </div>
      </div>

      {isPending && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
          <RefreshCw className="text-drive-blue size-3.5 animate-spin" />
          <span>Đang tải danh sách sinh viên...</span>
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          <span>Không thể tải danh sách sinh viên từ đợt trước.</span>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            className="h-7.5 px-3"
            onClick={onRefetch}
          >
            Tải lại
          </Button>
        </div>
      )}

      {!isPending && !isError && candidates.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4 text-center text-xs text-slate-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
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
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-xs transition-colors hover:border-slate-300 hover:bg-slate-50/70 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800/70"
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
                  <strong className="font-mono font-semibold">{app.studentCode}</strong> —{' '}
                  {app.studentName}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </DriveSurface>
  );
}
