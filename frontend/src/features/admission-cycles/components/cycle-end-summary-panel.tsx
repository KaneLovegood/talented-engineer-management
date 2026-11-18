'use client';

import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

import { computeCycleEndCounts } from '@/features/admission-cycles/lib/cycle-close-description';
import {
  type CycleEndSummary,
  isRosterCycleType,
} from '@/features/admission-cycles/types/admission-cycle.types';

interface CycleEndSummaryPanelProps {
  isError?: boolean;
  isLoading?: boolean;
  summary?: CycleEndSummary;
}

/** Google Material 3 tonal summary breakdown inside the close-cycle modal. */
export function CycleEndSummaryPanel({
  isError = false,
  isLoading = false,
  summary,
}: CycleEndSummaryPanelProps) {
  if (isLoading) {
    return (
      <div className="space-y-3 pt-1">
        <div className="bg-drive-card h-36 animate-pulse rounded-2xl dark:bg-neutral-800/70" />
        <div className="bg-drive-surface h-16 animate-pulse rounded-2xl dark:bg-neutral-800/50" />
      </div>
    );
  }

  if (isError || !summary) {
    return (
      <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50/90 p-3.5 text-xs text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
        <span>Không thể tải số liệu tổng quan. Vui lòng thử lại trước khi kết thúc đợt.</span>
      </div>
    );
  }

  const { explicitRejected, passed, pending, total } = computeCycleEndCounts(summary);
  const isRoster = isRosterCycleType(summary.type);

  return (
    <div className="space-y-3 pt-1">
      {/* Thẻ tổng hợp tonal Google Drive (#F0F4F9), không đóng khung nhiều lớp */}
      <div className="bg-drive-card rounded-2xl p-4 dark:bg-neutral-800/70">
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <span className="text-xs font-semibold text-slate-600 dark:text-neutral-300">
            Dự kiến kết quả khi chốt
          </span>
          <span className="text-xs font-semibold text-slate-900 tabular-nums dark:text-neutral-100">
            Tổng {total} hồ sơ
          </span>
        </div>

        <div className="divide-y divide-slate-200/75 border-t border-slate-200/75 text-xs sm:text-sm dark:divide-neutral-700/70 dark:border-neutral-700/70">
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="flex items-center gap-2.5 text-slate-700 dark:text-neutral-200">
              <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
              <span>Đã duyệt đạt</span>
            </span>
            <span className="font-mono font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
              {passed}
            </span>
          </div>

          {explicitRejected > 0 && (
            <div className="flex items-center justify-between gap-3 py-2">
              <span className="flex items-center gap-2.5 text-slate-700 dark:text-neutral-200">
                <span className="size-2 shrink-0 rounded-full bg-rose-500" />
                <span>Đã đánh giá không đạt</span>
              </span>
              <span className="font-mono font-bold text-rose-700 tabular-nums dark:text-rose-400">
                {explicitRejected}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="flex items-center gap-2.5 text-slate-700 dark:text-neutral-200">
              <span className="size-2 shrink-0 rounded-full bg-amber-500" />
              <span>Chưa duyệt hoặc chưa nộp</span>
              {pending > 0 && (
                <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  → Không đạt
                </span>
              )}
            </span>
            <span className="font-mono font-bold text-amber-700 tabular-nums dark:text-amber-400">
              {pending}
            </span>
          </div>
        </div>
      </div>

      {/* Một thông điệp hành động duy nhất, ngắn gọn và rõ ràng */}
      {pending > 0 ? (
        <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50/90 px-4 py-3 text-xs leading-relaxed text-rose-950 dark:bg-rose-950/40 dark:text-rose-100">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <p>
            Vẫn còn <strong>{pending} hồ sơ chưa có kết luận</strong>. Nếu kết thúc ngay, các hồ sơ
            này sẽ bị chốt là <strong>Không đạt</strong>
            {isRoster ? ', kết quả lên lớp/hoàn thành sẽ được áp dụng' : ''} và đợt sẽ{' '}
            <strong>khóa vĩnh viễn</strong>, không thể mở lại.
          </p>
        </div>
      ) : (
        <div className="bg-drive-surface flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs leading-relaxed text-slate-700 dark:bg-neutral-800/50 dark:text-neutral-300">
          <Info className="text-drive-blue mt-0.5 size-4 shrink-0" />
          <p>
            Toàn bộ hồ sơ đã được xử lý. Sau khi xác nhận kết thúc
            {isRoster ? ', kết quả lên lớp/hoàn thành sẽ được áp dụng ngay' : ''}, danh sách sẽ được{' '}
            <strong>chốt cố định</strong> và không thể mở lại hay chỉnh sửa.
          </p>
        </div>
      )}
    </div>
  );
}
