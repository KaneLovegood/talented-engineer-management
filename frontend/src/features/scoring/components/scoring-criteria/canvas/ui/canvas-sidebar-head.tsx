'use client';

import { Button } from '@/components/ui/button';
import {
  MaterialAddIcon,
  MaterialAutoAwesomeIcon,
  MaterialEditIcon,
  MaterialLinkIcon,
  MaterialReplayIcon,
  MaterialSaveIcon,
  MaterialTuneIcon,
} from '@/components/ui/material-icons';

export type CanvasSidebarTab = 'BLOCKS' | 'VARIABLES' | 'STYLE';

interface CanvasSidebarHeadProps {
  activeSidebarTab: CanvasSidebarTab;
  criteriaMode: boolean;
  isDraft: boolean;
  isSaving: boolean;
  onReset: () => void;
  onSave: () => void;
  onTabChange: (tab: CanvasSidebarTab) => void;
  readOnlyHint: string;
}

// Đầu thanh công cụ: nút lưu/khôi phục + Google Material 3 Segmented Button điều hướng
export function CanvasSidebarHead({
  activeSidebarTab,
  criteriaMode,
  isDraft,
  isSaving,
  onReset,
  onSave,
  onTabChange,
  readOnlyHint,
}: CanvasSidebarHeadProps) {
  return (
    <>
      {/* Header Action Tools */}
      <div className="border-b border-slate-100 pb-3 dark:border-neutral-800">
        {!isDraft && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <span className="font-semibold">Chế độ chỉ xem:</span> {readOnlyHint}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
              <MaterialEditIcon className="size-4" />
            </span>
            <div className="truncate">
              <h3 className="text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-neutral-100">
                Bộ công cụ
              </h3>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="xs"
              onClick={onReset}
              disabled={isSaving || !isDraft}
              className="h-8 gap-1 px-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              title={!isDraft ? readOnlyHint : 'Khôi phục mẫu chuẩn Phụ lục 1'}
            >
              <MaterialReplayIcon className="size-3.5" />
              <span>Khôi phục</span>
            </Button>
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              size="xs"
              onClick={onSave}
              disabled={isSaving || !isDraft}
              className="h-8 gap-1 px-3.5 text-xs font-semibold shadow-2xs disabled:cursor-not-allowed disabled:opacity-50"
              title={!isDraft ? readOnlyHint : undefined}
            >
              <MaterialSaveIcon className="size-3.5" />
              <span>{isSaving ? 'Đang lưu...' : 'Lưu'}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Google Material 3 Outlined Segmented Button: THÊM | GÁN TIÊU CHÍ | ĐỊNH DẠNG */}
      <div
        role="tablist"
        aria-label="Chế độ bộ công cụ"
        className="grid h-9 grid-cols-3 divide-x divide-slate-200 overflow-hidden rounded-full border border-slate-200 bg-white text-xs dark:divide-neutral-700 dark:border-neutral-700 dark:bg-neutral-900"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSidebarTab === 'BLOCKS'}
          onClick={() => onTabChange('BLOCKS')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 px-2 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]/40 focus-visible:ring-inset ${
            activeSidebarTab === 'BLOCKS'
              ? 'bg-[#E8F0FE] font-semibold text-[#1A73E8] dark:bg-[#4285F4]/20 dark:text-[#8AB4F8]'
              : 'font-medium text-[#444746] hover:bg-[#E8F0FE]/50 dark:text-neutral-300 dark:hover:bg-neutral-800/70'
          }`}
        >
          <MaterialAddIcon className="size-4 shrink-0 text-[#4285F4] dark:text-[#8AB4F8]" />
          <span>Thêm</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSidebarTab === 'VARIABLES'}
          onClick={() => onTabChange('VARIABLES')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 px-2 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#34A853]/40 focus-visible:ring-inset ${
            activeSidebarTab === 'VARIABLES'
              ? 'bg-[#E6F4EA] font-semibold text-[#1E8E3E] dark:bg-[#34A853]/20 dark:text-[#81C995]'
              : 'font-medium text-[#444746] hover:bg-[#E6F4EA]/55 dark:text-neutral-300 dark:hover:bg-neutral-800/70'
          }`}
        >
          {criteriaMode ? (
            <MaterialLinkIcon className="size-3.5 shrink-0 text-[#34A853] dark:text-[#81C995]" />
          ) : (
            <MaterialAutoAwesomeIcon className="size-3.5 shrink-0 text-[#34A853] dark:text-[#81C995]" />
          )}
          <span className="truncate">{criteriaMode ? 'Gán tiêu chí' : 'Biến tự động'}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSidebarTab === 'STYLE'}
          onClick={() => onTabChange('STYLE')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 px-2 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#FBBC04]/45 focus-visible:ring-inset ${
            activeSidebarTab === 'STYLE'
              ? 'bg-[#FEF7E0] font-semibold text-[#B06000] dark:bg-[#FBBC04]/20 dark:text-[#FDD663]'
              : 'font-medium text-[#444746] hover:bg-[#FEF7E0]/65 dark:text-neutral-300 dark:hover:bg-neutral-800/70'
          }`}
        >
          <MaterialTuneIcon className="size-3.5 shrink-0 text-[#FBBC04] dark:text-[#FDD663]" />
          <span>Định dạng</span>
        </button>
      </div>
    </>
  );
}
