'use client';

import { AlertCircle, AlertTriangle, ArrowRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import type { FormTemplateSyncStatus } from '@/features/scoring/utils/form-template-sync';

interface FormTemplateSyncBannerProps {
  actionLabel?: string;
  onOpenDesigner?: () => void;
  status: FormTemplateSyncStatus;
}

/**
 * Thông báo trạng thái đồng bộ giữa danh sách tiêu chí và mẫu đơn xét tuyển đi kèm:
 * - Error (đỏ): có {{criterion:CODE}} trên đơn trỏ tới tiêu chí đã xóa -> phải cập nhật trước khi công bố.
 * - Warning (vàng): có tiêu chí chưa gắn lên đơn hoặc trường con cũ -> khuyến nghị kiểm tra/gắn thêm.
 */
export function FormTemplateSyncBanner({
  actionLabel = 'Cập nhật mẫu đơn',
  onOpenDesigner,
  status,
}: FormTemplateSyncBannerProps) {
  if (status.severity === 'ok') {
    return null;
  }

  const isError = status.severity === 'error';
  const unassignedCount = status.unassignedCriteria.length;
  const unassignedPreview = status.unassignedCriteria
    .slice(0, 3)
    .map((item) => item.name)
    .join(', ');

  return (
    <DismissibleNotice
      role={isError ? 'alert' : 'status'}
      dismissKey={`${status.severity}:${status.orphanedCodes.join(',')}:${unassignedCount}:${status.staleHiddenFieldCount}`}
      className={`flex flex-col gap-3 rounded-xl border px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between ${
        isError
          ? 'border-rose-200 bg-rose-50/90 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-100'
          : 'border-amber-200 bg-amber-50/90 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-100'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isError ? (
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
        )}
        <div className="space-y-1">
          <p className="font-semibold">
            {isError
              ? 'Mẫu đơn xét tuyển có vị trí gắn tiêu chí đã bị xóa'
              : 'Mẫu đơn xét tuyển cần kiểm tra đồng bộ với bộ tiêu chí'}
          </p>
          <ul className="list-disc space-y-0.5 pl-4 leading-relaxed opacity-90">
            {status.orphanedCodes.length > 0 && (
              <li>
                Có <strong>{status.orphanedCodes.length}</strong> vị trí trên đơn đang gắn mã tiêu
                chí không còn tồn tại ({status.orphanedCodes.join(', ')}). Cần gỡ hoặc thay thế
                trước khi công bố phiên bản.
              </li>
            )}
            {unassignedCount > 0 && (
              <li>
                Có <strong>{unassignedCount}</strong> tiêu chí chưa được gắn lên mẫu đơn giấy
                {unassignedPreview
                  ? `: ${unassignedPreview}${unassignedCount > 3 ? `, ...` : ''}`
                  : ''}
                .
              </li>
            )}
            {status.staleHiddenFieldCount > 0 && (
              <li>
                Có <strong>{status.staleHiddenFieldCount}</strong> nhãn trường con cũ không còn khớp
                với cấu hình nhập liệu hiện tại — nhấn Lưu trong trình thiết kế để tự dọn sạch.
              </li>
            )}
          </ul>
        </div>
      </div>

      {onOpenDesigner && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenDesigner}
          className={`bg-drive-surface shrink-0 gap-1.5 rounded-full text-xs font-semibold shadow-2xs ${
            isError
              ? 'border-rose-300 text-rose-700 hover:bg-rose-100/70 dark:border-rose-700 dark:text-rose-200 dark:hover:bg-rose-950/70'
              : 'border-amber-300 text-amber-800 hover:bg-amber-100/70 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-950/70'
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Button>
      )}
    </DismissibleNotice>
  );
}

/**
 * Huy hiệu đếm nhỏ gắn trên nút "Thiết kế mẫu đơn" để nhận biết nhanh độ đồng bộ.
 */
export function FormTemplateSyncBadge({ status }: { status: FormTemplateSyncStatus }) {
  if (status.severity === 'ok') {
    return null;
  }
  const issueCount =
    status.orphanedCodes.length > 0
      ? status.orphanedCodes.length
      : status.unassignedCriteria.length || status.staleHiddenFieldCount;
  if (!issueCount) {
    return null;
  }
  return (
    <span
      className={`ml-0.5 inline-flex min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-bold tabular-nums ${
        status.severity === 'error' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
      }`}
    >
      {issueCount}
    </span>
  );
}
