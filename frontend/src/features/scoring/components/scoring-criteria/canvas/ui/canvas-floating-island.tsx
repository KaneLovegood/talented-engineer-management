'use client';

import { ChevronDown } from 'lucide-react';
import { useRef, useState } from 'react';

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
import {
  MaterialAddIcon,
  MaterialAutoAwesomeIcon,
  MaterialDescriptionIcon,
  MaterialEditIcon,
  MaterialLibraryBooksIcon,
  MaterialLinkIcon,
  MaterialLockIcon,
  MaterialReplayIcon,
  MaterialSaveIcon,
  MaterialVisibilityIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CanvasBlockType } from '@/features/admission-cycles/types/application-form-template.types';
import type { CanvasDrawerTab } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { CanvasBlockPickerPopover } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-inline-inserter';
import { cn } from '@/lib/utils';

interface CanvasFloatingIslandProps {
  activeDrawerTab: CanvasDrawerTab;
  assignedCriteriaCount: number;
  criteriaMode: boolean;
  importTemplateDisabled?: boolean;
  isDraft: boolean;
  isDrawerOpen: boolean;
  isPreviewWithSample: boolean;
  isSaving: boolean;
  onOpenFullscreen: () => void;
  onOpenImportTemplate?: () => void;
  onPreviewChange: (value: boolean) => void;
  onReset: () => void;
  onSave: () => void;
  onToggleDrawerTab: (tab: CanvasDrawerTab) => void;
  readOnlyHint: string;
  totalCriteriaCount: number;
}

/**
 * Thanh công cụ nổi 1 hàng duy nhất phía trên tờ A4 (không bao giờ rớt nút Lưu xuống hàng 2):
 * - Chỉ xem: `[Bố cục chuẩn | Xem dữ liệu mẫu]` · `Chỉ xem` · `👁️`
 * - Chỉnh sửa: `[Chỉnh sửa | Xem dữ liệu mẫu]` · `Tiêu chí (x/y)` / `Biến tự động` · `Mẫu có sẵn ▾` · `👁️` · `Lưu`
 */
export function CanvasFloatingIsland({
  activeDrawerTab,
  assignedCriteriaCount,
  criteriaMode,
  importTemplateDisabled = false,
  isDraft,
  isDrawerOpen,
  isPreviewWithSample,
  isSaving,
  onOpenFullscreen,
  onOpenImportTemplate,
  onPreviewChange,
  onReset,
  onSave,
  onToggleDrawerTab,
  readOnlyHint,
  totalCriteriaCount,
}: CanvasFloatingIslandProps) {
  const templateMenuBtnRef = useRef<HTMLButtonElement>(null);
  const [isTemplateMenuOpen, setIsTemplateMenuOpen] = useState(false);

  const isVariablesOpen = isDrawerOpen && activeDrawerTab === 'VARIABLES';
  const hasUnassignedCriteria =
    criteriaMode && totalCriteriaCount > 0 && assignedCriteriaCount < totalCriteriaCount;
  const allCriteriaAssigned =
    criteriaMode && totalCriteriaCount > 0 && assignedCriteriaCount >= totalCriteriaCount;

  return (
    <div className="flex justify-center print:hidden">
      <div
        role="toolbar"
        aria-label="Thanh công cụ mẫu đơn"
        className="no-scrollbar border-line/85 bg-drive-surface/95 inline-flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-full border p-1.5 text-xs shadow-[0_6px_22px_rgba(15,23,42,0.08)] backdrop-blur-md select-none dark:shadow-[0_6px_22px_rgba(0,0,0,0.35)]"
      >
        {/* Chuyển chế độ Chỉnh sửa ↔ Xem dữ liệu mẫu */}
        <div
          role="tablist"
          aria-label="Chế độ hiển thị tờ đơn"
          className="bg-surface-2 inline-flex shrink-0 items-center rounded-full p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isPreviewWithSample}
            onClick={() => onPreviewChange(false)}
            className={cn(
              'focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-all outline-none focus-visible:ring-2 sm:h-7.5 sm:px-3 sm:text-xs',
              !isPreviewWithSample
                ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                : 'text-fg-muted hover:text-fg',
            )}
          >
            {isDraft ? (
              <MaterialEditIcon className="size-3.5 shrink-0" />
            ) : (
              <MaterialDescriptionIcon className="size-3.5 shrink-0" />
            )}
            <span className="sm:hidden">{isDraft ? 'Sửa' : 'Bố cục'}</span>
            <span className="hidden sm:inline">{isDraft ? 'Chỉnh sửa' : 'Bố cục chuẩn'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={isPreviewWithSample}
            onClick={() => onPreviewChange(true)}
            className={cn(
              'focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-all outline-none focus-visible:ring-2 sm:h-7.5 sm:px-3 sm:text-xs',
              isPreviewWithSample
                ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                : 'text-fg-muted hover:text-fg',
            )}
          >
            <MaterialAutoAwesomeIcon
              className={cn(
                'size-3.5 shrink-0',
                isPreviewWithSample ? 'text-drive-blue-on-container' : 'text-amber-500',
              )}
            />
            <span className="sm:hidden">Xem mẫu</span>
            <span className="hidden sm:inline">Xem dữ liệu mẫu</span>
          </button>
        </div>

        {/* Chế độ chỉ xem */}
        {!isDraft ? (
          <>
            <span aria-hidden="true" className="bg-line/80 hidden h-4 w-px shrink-0 sm:block" />
            <SimpleTooltip content={readOnlyHint || 'Phiên bản đang ở chế độ chỉ xem'}>
              <span className="inline-flex h-7.5 shrink-0 items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 text-[11px] font-semibold whitespace-nowrap text-amber-800 sm:px-3 sm:text-xs dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
                <MaterialLockIcon className="size-3.5 shrink-0" />
                <span>Chỉ xem</span>
              </span>
            </SimpleTooltip>
          </>
        ) : (
          <>
            <span aria-hidden="true" className="bg-line/80 hidden h-4 w-px shrink-0 md:block" />

            {/* Nút mở bảng Tiêu chí (hoặc Biến tự động) theo ngữ cảnh */}
            <button
              type="button"
              aria-pressed={isVariablesOpen}
              onClick={() => onToggleDrawerTab('VARIABLES')}
              className={cn(
                'focus-visible:ring-accent/40 hidden h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 md:inline-flex',
                isVariablesOpen
                  ? 'border-emerald-500/45 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : hasUnassignedCriteria
                    ? 'border-amber-300/85 bg-amber-50/90 text-amber-800 hover:bg-amber-100/80 dark:border-amber-700/75 dark:bg-amber-950/45 dark:text-amber-200 dark:hover:bg-amber-950/70'
                    : allCriteriaAssigned
                      ? 'border-emerald-200/90 bg-emerald-50/55 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200'
                      : 'border-line/80 bg-surface-1 text-fg hover:bg-surface-2',
              )}
            >
              {criteriaMode ? (
                <MaterialLinkIcon
                  className={cn(
                    'size-3.5 shrink-0',
                    hasUnassignedCriteria && !isVariablesOpen
                      ? 'text-amber-600 dark:text-amber-300'
                      : 'text-emerald-600 dark:text-emerald-400',
                  )}
                />
              ) : (
                <MaterialAutoAwesomeIcon className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>
                {criteriaMode
                  ? `Tiêu chí (${assignedCriteriaCount}/${totalCriteriaCount})`
                  : 'Biến tự động'}
              </span>
            </button>

            {/* Menu gom Mẫu có sẵn (Chọn từ Thư viện mẫu + Đặt lại Phụ lục 1) */}
            <button
              ref={templateMenuBtnRef}
              type="button"
              aria-expanded={isTemplateMenuOpen}
              aria-haspopup="menu"
              onClick={() => setIsTemplateMenuOpen((prev) => !prev)}
              className={cn(
                'focus-visible:ring-accent/40 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 sm:px-3',
                isTemplateMenuOpen
                  ? 'border-drive-blue/35 bg-drive-blue-container text-drive-blue-on-container'
                  : 'border-line/80 bg-surface-1 text-fg hover:bg-surface-2',
              )}
            >
              <MaterialLibraryBooksIcon className="size-3.5 shrink-0" />
              <span className="hidden sm:inline">Mẫu có sẵn</span>
              <ChevronDown
                className={cn(
                  'size-3.5 shrink-0 transition-transform',
                  isTemplateMenuOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>

            <AnchoredFloatingPortal
              open={isTemplateMenuOpen}
              anchorRef={templateMenuBtnRef}
              align="end"
              minWidth={248}
              onDismiss={() => setIsTemplateMenuOpen(false)}
              role="menu"
              aria-label="Tùy chọn mẫu đơn có sẵn"
              className="border-line bg-drive-surface text-fg rounded-2xl border p-1.5 font-sans shadow-[0_12px_32px_rgba(15,23,42,0.14)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
            >
              {onOpenImportTemplate ? (
                <button
                  type="button"
                  role="menuitem"
                  disabled={importTemplateDisabled}
                  onClick={() => {
                    setIsTemplateMenuOpen(false);
                    onOpenImportTemplate();
                  }}
                  className="hover:bg-surface-2 focus-visible:ring-accent/40 flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-45"
                >
                  <span className="bg-drive-blue-container text-drive-blue-on-container mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg">
                    <MaterialLibraryBooksIcon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-fg block text-xs font-semibold">
                      Chọn từ Thư viện mẫu
                    </span>
                    <span className="text-fg-muted block text-[11px]">
                      Nạp bố cục từ mẫu đơn đã lưu sẵn
                    </span>
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                role="menuitem"
                disabled={isSaving}
                onClick={() => {
                  setIsTemplateMenuOpen(false);
                  onReset();
                }}
                className="hover:bg-surface-2 focus-visible:ring-accent/40 flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-45"
              >
                <span className="bg-surface-2 text-fg-muted mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg">
                  <MaterialReplayIcon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-fg block text-xs font-semibold">
                    Đặt lại mẫu chuẩn Phụ lục 1
                  </span>
                  <span className="text-fg-muted block text-[11px]">
                    Khôi phục cấu trúc mặc định của trường
                  </span>
                </span>
              </button>
            </AnchoredFloatingPortal>
          </>
        )}

        <span aria-hidden="true" className="bg-line/80 h-4 w-px shrink-0" />

        {/* Xem toàn màn hình */}
        <SimpleTooltip content="Xem mẫu đơn toàn màn hình">
          <button
            type="button"
            onClick={onOpenFullscreen}
            aria-label="Xem mẫu đơn toàn màn hình"
            className="border-line/80 bg-surface-1 text-fg-muted hover:bg-drive-blue-container/60 hover:text-drive-blue-on-container hover:border-drive-blue/30 focus-visible:ring-accent/40 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border transition-colors outline-none focus-visible:ring-2"
          >
            <MaterialVisibilityIcon className="size-4" />
          </button>
        </SimpleTooltip>

        {/* Nút Lưu chính (luôn nằm cùng 1 hàng) */}
        {isDraft ? (
          <button
            type="button"
            disabled={isSaving}
            onClick={onSave}
            className="bg-drive-blue hover:bg-drive-blue-hover focus-visible:ring-accent/40 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap text-white shadow-2xs transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50"
          >
            <MaterialSaveIcon className="size-3.5 shrink-0" />
            <span>{isSaving ? 'Đang lưu...' : 'Lưu'}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface CanvasMobileFabBarProps {
  assignedCriteriaCount: number;
  criteriaMode: boolean;
  insertIndex: number;
  onInsertBlockAt: (type: CanvasBlockType, insertIndex: number) => void;
  onOpenVariables: () => void;
  totalCriteriaCount: number;
}

/** Cụm nút nổi trên di động (`< md`): mở bảng Tiêu chí/Biến và chèn mục nhanh. */
export function CanvasMobileFabBar({
  assignedCriteriaCount,
  criteriaMode,
  insertIndex,
  onInsertBlockAt,
  onOpenVariables,
  totalCriteriaCount,
}: CanvasMobileFabBarProps) {
  const mobileInsertBtnRef = useRef<HTMLButtonElement>(null);
  const [isInsertOpen, setIsInsertOpen] = useState(false);

  return (
    <div className="fixed right-4 bottom-28 z-30 flex items-center gap-2 md:hidden print:hidden">
      <button
        type="button"
        onClick={onOpenVariables}
        className="border-line bg-drive-surface text-fg hover:bg-surface-2 focus-visible:ring-accent/40 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-lg transition-transform outline-none active:scale-95 focus-visible:ring-2"
      >
        {criteriaMode ? (
          <MaterialLinkIcon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <MaterialAutoAwesomeIcon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <span>
          {criteriaMode
            ? `Tiêu chí (${assignedCriteriaCount}/${totalCriteriaCount})`
            : 'Biến tự động'}
        </span>
      </button>

      <button
        ref={mobileInsertBtnRef}
        type="button"
        aria-expanded={isInsertOpen}
        aria-haspopup="menu"
        onClick={() => setIsInsertOpen((prev) => !prev)}
        className="bg-drive-blue hover:bg-drive-blue-hover focus-visible:ring-accent/40 inline-flex h-10 cursor-pointer items-center gap-1 rounded-full px-3.5 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(11,87,208,0.35)] transition-transform outline-none active:scale-95 focus-visible:ring-2"
      >
        <MaterialAddIcon className="size-4 shrink-0" />
        <span>Chèn mục</span>
      </button>

      <CanvasBlockPickerPopover
        open={isInsertOpen}
        anchorRef={mobileInsertBtnRef}
        align="end"
        preferredSide="top"
        onClose={() => setIsInsertOpen(false)}
        onSelect={(type) => onInsertBlockAt(type, insertIndex)}
      />
    </div>
  );
}
