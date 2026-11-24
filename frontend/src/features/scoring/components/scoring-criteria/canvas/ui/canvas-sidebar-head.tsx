'use client';

import { PenTool, RotateCcw, Save } from 'lucide-react';

import { Button } from '@/components/ui/button';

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

function MaterialIcon({ className, path }: { className?: string; path: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d={path} />
    </svg>
  );
}

const MATERIAL_ADD_PATH = 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z';
const MATERIAL_LINK_PATH =
  'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z';
const MATERIAL_AUTO_AWESOME_PATH =
  'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z';
const MATERIAL_TUNE_PATH =
  'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z';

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
              <PenTool className="size-4" />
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
              variant="outline"
              size="sm"
              onClick={onReset}
              disabled={isSaving || !isDraft}
              className="h-7 cursor-pointer px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              title={!isDraft ? readOnlyHint : 'Khôi phục mẫu chuẩn Phụ lục 1'}
            >
              <RotateCcw className="mr-1 size-3" /> Khôi phục
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onSave}
              disabled={isSaving || !isDraft}
              className="h-7 cursor-pointer bg-blue-600 px-3 text-[11px] font-bold text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              title={!isDraft ? readOnlyHint : undefined}
            >
              <Save className="mr-1 size-3" />
              {isSaving ? 'Đang lưu...' : 'Lưu'}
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
          <MaterialIcon
            path={MATERIAL_ADD_PATH}
            className="size-4 shrink-0 text-[#4285F4] dark:text-[#8AB4F8]"
          />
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
          <MaterialIcon
            path={criteriaMode ? MATERIAL_LINK_PATH : MATERIAL_AUTO_AWESOME_PATH}
            className="size-3.5 shrink-0 text-[#34A853] dark:text-[#81C995]"
          />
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
          <MaterialIcon
            path={MATERIAL_TUNE_PATH}
            className="size-3.5 shrink-0 text-[#FBBC04] dark:text-[#FDD663]"
          />
          <span>Định dạng</span>
        </button>
      </div>
    </>
  );
}
