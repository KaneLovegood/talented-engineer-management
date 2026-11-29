'use client';

import { Maximize2 } from 'lucide-react';
import type { ReactNode } from 'react';

import {
  MaterialAutoAwesomeIcon,
  MaterialDescriptionIcon,
  MaterialEditIcon,
  MaterialLibraryBooksIcon,
  MaterialLinkIcon,
  MaterialLockIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface CanvasCompactPreviewCardProps {
  assignedCriteriaCount: number;
  blockCount: number;
  children: ReactNode;
  criteriaMode: boolean;
  importTemplateDisabled?: boolean;
  isDraft: boolean;
  isPreviewWithSample: boolean;
  onOpenFullscreen: () => void;
  onOpenImportTemplate?: () => void;
  onPreviewWithSampleChange: (value: boolean) => void;
  readOnlyHint?: string;
  totalCriteriaCount: number;
}

/**
 * Thẻ xem trước gọn của tờ đơn A4 khi đóng trình chỉnh sửa toàn màn hình
 * (hoặc trên màn Tạo mẫu Thư viện / chế độ chỉ xem), kèm nút mở trình chỉnh sửa toàn màn hình.
 */
export function CanvasCompactPreviewCard({
  assignedCriteriaCount,
  blockCount,
  children,
  criteriaMode,
  importTemplateDisabled = false,
  isDraft,
  isPreviewWithSample,
  onOpenFullscreen,
  onOpenImportTemplate,
  onPreviewWithSampleChange,
  readOnlyHint,
  totalCriteriaCount,
}: CanvasCompactPreviewCardProps) {
  const hasUnassigned =
    criteriaMode && totalCriteriaCount > 0 && assignedCriteriaCount < totalCriteriaCount;
  const allAssigned =
    criteriaMode && totalCriteriaCount > 0 && assignedCriteriaCount >= totalCriteriaCount;

  return (
    <div className="border-line/85 bg-drive-surface overflow-hidden rounded-2xl border shadow-2xs print:overflow-visible print:border-0 print:bg-white print:shadow-none">
      {/* Thanh tóm tắt & mở trình chỉnh sửa toàn màn hình */}
      <div className="border-line/70 bg-drive-surface flex flex-wrap items-center justify-between gap-2.5 border-b px-3.5 py-3 sm:px-5 print:hidden">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="border-line bg-surface-1 text-fg-muted inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium">
            <MaterialDescriptionIcon className="text-drive-blue size-3.5 shrink-0" />
            <span>Khổ A4 chuẩn · {blockCount} mục</span>
          </span>

          {criteriaMode && totalCriteriaCount > 0 ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold tabular-nums',
                hasUnassigned
                  ? 'border-amber-200/90 bg-amber-50/90 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/45 dark:text-amber-200'
                  : allAssigned
                    ? 'border-emerald-200/90 bg-emerald-50/85 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-line bg-surface-1 text-fg-muted',
              )}
            >
              <MaterialLinkIcon className="size-3.5 shrink-0" />
              <span>
                Đã gắn {assignedCriteriaCount}/{totalCriteriaCount} tiêu chí
              </span>
            </span>
          ) : null}

          {!isDraft ? (
            <SimpleTooltip content={readOnlyHint || 'Phiên bản đang ở chế độ chỉ xem'}>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-1 font-semibold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/45 dark:text-amber-200">
                <MaterialLockIcon className="size-3.5 shrink-0" />
                <span>Chỉ xem</span>
              </span>
            </SimpleTooltip>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {isDraft && onOpenImportTemplate ? (
            <button
              type="button"
              disabled={importTemplateDisabled}
              onClick={onOpenImportTemplate}
              className="border-line bg-surface-1 text-fg hover:bg-surface-2 focus-visible:ring-accent/40 inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45"
            >
              <MaterialLibraryBooksIcon className="text-drive-blue size-3.5 shrink-0" />
              <span>Phôi mẫu</span>
            </button>
          ) : null}

          <button
            type="button"
            aria-pressed={isPreviewWithSample}
            onClick={() => onPreviewWithSampleChange(!isPreviewWithSample)}
            className={cn(
              'focus-visible:ring-accent/40 inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
              isPreviewWithSample
                ? 'border-drive-blue/30 bg-drive-blue-container text-drive-blue-on-container font-semibold'
                : 'border-line bg-surface-1 text-fg hover:bg-surface-2 font-medium',
            )}
          >
            <MaterialAutoAwesomeIcon
              className={cn(
                'size-3.5 shrink-0',
                isPreviewWithSample ? 'text-drive-blue-on-container' : 'text-amber-500',
              )}
            />
            <span>{isPreviewWithSample ? 'Tắt dữ liệu mẫu' : 'Bật dữ liệu mẫu'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenFullscreen}
            className="bg-drive-blue hover:bg-drive-blue-hover focus-visible:ring-accent/40 inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap text-white shadow-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            {isDraft ? (
              <MaterialEditIcon className="size-3.5 shrink-0" />
            ) : (
              <Maximize2 className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isDraft ? 'Chỉnh sửa toàn màn hình' : 'Xem toàn màn hình'}</span>
          </button>
        </div>
      </div>

      {/* Vùng xem trước gọn tờ giấy A4 — bấm vào tờ đơn để mở ngay trình chỉnh sửa toàn màn hình */}
      <div className="bg-surface-2/75 relative max-h-[540px] overflow-y-auto overscroll-contain p-3 sm:p-6 print:max-h-none print:overflow-visible print:bg-white print:p-0">
        <div
          role="button"
          tabIndex={0}
          aria-label={
            isDraft ? 'Bấm để mở trình chỉnh sửa toàn màn hình' : 'Bấm để xem toàn màn hình'
          }
          onClick={onOpenFullscreen}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onOpenFullscreen();
            }
          }}
          className="group relative mx-auto max-w-[794px] cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#0B57D0]/50"
        >
          <div className="pointer-events-none select-none">{children}</div>
          <div className="pointer-events-none sticky bottom-3 mt-3 flex justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 print:hidden">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900/90 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm">
              {isDraft ? (
                <MaterialEditIcon className="size-3.5 shrink-0" />
              ) : (
                <Maximize2 className="size-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{isDraft ? 'Bấm để chỉnh sửa toàn màn hình' : 'Bấm để xem toàn màn hình'}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
