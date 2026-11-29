'use client';

import { CheckCircle2, LoaderCircle, Redo2, Sun, Undo2 } from 'lucide-react';

import {
  MaterialAutoAwesomeIcon,
  MaterialCloseIcon,
  MaterialLibraryBooksIcon,
  MaterialLockIcon,
  MaterialReplayIcon,
  MaterialSaveIcon,
  MaterialZoomInIcon,
  MaterialZoomOutIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CanvasHeaderPrimaryAction } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { cn } from '@/lib/utils';

export interface CanvasEditorHeaderProps {
  blockCount: number;
  canRedo?: boolean;
  canUndo?: boolean;
  editable?: boolean;
  importTemplateDisabled?: boolean;
  isPreviewWithSample: boolean;
  isSaving?: boolean;
  keepPaperWhite?: boolean;
  onClose: () => void;
  onKeepPaperWhiteChange?: (value: boolean) => void;
  onOpenImportTemplate?: () => void;
  onPreviewWithSampleChange: (value: boolean) => void;
  onRedo?: () => void;
  onReset?: () => void;
  onSave?: () => void;
  onUndo?: () => void;
  primaryAction?: CanvasHeaderPrimaryAction;
  readOnlyHint?: string;
  title?: string;
  zoom?: {
    canZoomIn: boolean;
    canZoomOut: boolean;
    displayPercent: number;
    isCompact?: boolean;
    onResetToFit: () => void;
    onZoomIn: () => void;
    onZoomOut: () => void;
  };
}

/**
 * Thanh đầu gọn cho trình chỉnh sửa / xem mẫu đơn toàn màn hình:
 * - Desktop (`sm:+`): 1 hàng 56px đầy đủ công cụ.
 * - Điện thoại (`< sm`): 2 hàng gọn gàng — hàng 1 luôn hiện Đóng, tiêu đề, Lưu & Kích hoạt
 *   không bao giờ bị tràn mép; hàng 2 chứa Hoàn tác/Làm lại, Khôi phục, Phôi mẫu, Thu phóng & Mẫu.
 */
export function CanvasEditorHeader({
  blockCount,
  canRedo = false,
  canUndo = false,
  editable = false,
  importTemplateDisabled = false,
  isPreviewWithSample,
  isSaving = false,
  keepPaperWhite = false,
  onClose,
  onKeepPaperWhiteChange,
  onOpenImportTemplate,
  onPreviewWithSampleChange,
  onRedo,
  onReset,
  onSave,
  onUndo,
  primaryAction,
  readOnlyHint,
  title = 'Mẫu đơn xét tuyển',
  zoom,
}: CanvasEditorHeaderProps) {
  const hasPrimaryAction = Boolean(primaryAction);

  const renderPrimaryAction = (compactMobile: boolean) => {
    if (!primaryAction) {
      return null;
    }
    const btn = (
      <button
        type="button"
        disabled={Boolean(primaryAction.disabled || primaryAction.isLoading || isSaving)}
        onClick={primaryAction.onClick}
        className={cn(
          'bg-drive-blue hover:bg-drive-blue-hover text-drive-blue-on focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full text-xs font-semibold whitespace-nowrap shadow-xs transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
          compactMobile ? 'h-8.5 px-3' : 'h-8.5 px-3.5',
        )}
      >
        {primaryAction.isLoading ? (
          <LoaderCircle className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>
          {primaryAction.isLoading
            ? (primaryAction.loadingLabel ?? 'Đang xử lý...')
            : compactMobile
              ? (primaryAction.mobileLabel ?? primaryAction.label)
              : primaryAction.label}
        </span>
      </button>
    );

    if (primaryAction.disabledReason) {
      return (
        <SimpleTooltip content={primaryAction.disabledReason}>
          <span className="inline-flex">{btn}</span>
        </SimpleTooltip>
      );
    }
    return btn;
  };

  const renderSaveButton = (compactMobile: boolean) => {
    if (!editable || !onSave) {
      return null;
    }
    const iconOnlyOnMobile = compactMobile && hasPrimaryAction;
    return (
      <SimpleTooltip content={isSaving ? 'Đang lưu...' : 'Lưu bố cục mẫu đơn'}>
        <button
          type="button"
          disabled={isSaving || Boolean(primaryAction?.isLoading)}
          onClick={onSave}
          aria-label={isSaving ? 'Đang lưu mẫu đơn' : 'Lưu mẫu đơn'}
          className={cn(
            'focus-visible:ring-accent/40 inline-flex h-8.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
            iconOnlyOnMobile ? 'w-8.5 px-0' : 'px-3.5',
            hasPrimaryAction
              ? 'border-line/80 bg-drive-surface text-fg hover:bg-surface-2 border'
              : 'bg-drive-blue hover:bg-drive-blue-hover text-drive-blue-on shadow-xs',
          )}
        >
          <MaterialSaveIcon className="size-3.5 shrink-0" />
          {!iconOnlyOnMobile ? <span>{isSaving ? 'Đang lưu...' : 'Lưu'}</span> : null}
        </button>
      </SimpleTooltip>
    );
  };

  const renderZoomControl = (compactMobile: boolean) => {
    if (!zoom) {
      return null;
    }
    return (
      <div
        role="group"
        aria-label="Thu phóng tờ đơn"
        className="border-line/75 bg-surface-2/85 inline-flex shrink-0 items-center rounded-full border p-0.5"
      >
        <SimpleTooltip content="Thu nhỏ">
          <button
            type="button"
            aria-label="Thu nhỏ trang"
            disabled={!zoom.canZoomOut}
            onClick={zoom.onZoomOut}
            className="text-fg-muted hover:bg-drive-surface hover:text-fg focus-visible:ring-accent/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35 sm:size-7.5"
          >
            <MaterialZoomOutIcon className="size-3.5 sm:size-4" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content={zoom.isCompact ? 'Đặt lại vừa màn hình' : 'Đặt lại tỷ lệ 100%'}>
          <button
            type="button"
            onClick={zoom.onResetToFit}
            aria-label={`Tỷ lệ hiển thị ${zoom.displayPercent}%, bấm để đặt lại`}
            className={cn(
              'text-fg hover:bg-drive-surface focus-visible:ring-accent/40 cursor-pointer rounded-full py-1 text-center font-mono text-[11px] font-semibold tabular-nums transition-colors focus-visible:ring-2 focus-visible:outline-none',
              compactMobile ? 'min-w-[38px] px-1' : 'min-w-[46px] px-1.5',
            )}
          >
            {zoom.displayPercent}%
          </button>
        </SimpleTooltip>

        <SimpleTooltip content="Phóng to">
          <button
            type="button"
            aria-label="Phóng to trang"
            disabled={!zoom.canZoomIn}
            onClick={zoom.onZoomIn}
            className="text-fg-muted hover:bg-drive-surface hover:text-fg focus-visible:ring-accent/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35 sm:size-7.5"
          >
            <MaterialZoomInIcon className="size-3.5 sm:size-4" />
          </button>
        </SimpleTooltip>
      </div>
    );
  };

  const renderKeepPaperWhiteToggle = (compactMobile: boolean) => {
    if (!onKeepPaperWhiteChange) {
      return null;
    }
    return (
      <SimpleTooltip
        content={
          keepPaperWhite
            ? 'Tắt giữ màu giấy (theo nền sáng/tối của giao diện)'
            : 'Giữ màu giấy trắng và các nút bên trong nền sáng'
        }
      >
        <button
          type="button"
          aria-pressed={keepPaperWhite}
          aria-label="Giữ màu giấy trắng"
          onClick={() => onKeepPaperWhiteChange(!keepPaperWhite)}
          className={cn(
            'focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs leading-none whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
            compactMobile ? 'size-8 px-0' : 'h-8.5 px-2.5 xl:px-3',
            keepPaperWhite
              ? 'border-drive-blue/30 bg-drive-blue-container text-drive-blue-on-container font-semibold'
              : 'border-line/80 bg-drive-surface text-fg hover:bg-surface-2 font-medium',
          )}
        >
          <Sun
            className={cn(
              'size-3.5 shrink-0',
              keepPaperWhite ? 'text-drive-blue-on-container' : 'text-fg-muted',
            )}
            aria-hidden="true"
          />
          {!compactMobile ? <span className="hidden xl:inline">Giữ màu giấy</span> : null}
        </button>
      </SimpleTooltip>
    );
  };

  const renderSampleToggle = (compactMobile: boolean) => (
    <button
      type="button"
      aria-pressed={isPreviewWithSample}
      onClick={() => onPreviewWithSampleChange(!isPreviewWithSample)}
      title={
        isPreviewWithSample
          ? 'Ẩn dữ liệu sinh viên mẫu để quay về chỉnh sửa / xem biến gốc'
          : 'Hiển thị dữ liệu sinh viên mẫu trên tờ đơn'
      }
      className={cn(
        'focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border text-xs leading-none whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
        compactMobile ? 'h-8 px-2.5' : 'h-8.5 px-3.5',
        isPreviewWithSample
          ? 'border-drive-blue/30 bg-drive-blue-container text-drive-blue-on-container font-semibold'
          : 'border-line/80 bg-drive-surface text-fg hover:bg-surface-2 font-medium',
      )}
    >
      <MaterialAutoAwesomeIcon
        className={cn(
          'size-3.5 shrink-0 sm:size-4',
          isPreviewWithSample ? 'text-drive-blue-on-container' : 'text-warn',
        )}
      />
      <span>
        {compactMobile
          ? isPreviewWithSample
            ? 'Ẩn mẫu'
            : 'Mẫu'
          : isPreviewWithSample
            ? 'Tắt dữ liệu mẫu'
            : 'Bật dữ liệu mẫu'}
      </span>
    </button>
  );

  const renderEditTools = (compactMobile: boolean) => {
    if (!editable) {
      return null;
    }
    return (
      <>
        <div
          role="group"
          aria-label="Hoàn tác và làm lại"
          className="border-line/75 bg-surface-2/85 inline-flex shrink-0 items-center rounded-full border p-0.5"
        >
          <SimpleTooltip content="Hoàn tác (Ctrl+Z)">
            <button
              type="button"
              aria-label="Hoàn tác"
              disabled={!canUndo || isSaving}
              onClick={onUndo}
              className="text-fg-muted hover:bg-drive-surface hover:text-fg focus-visible:ring-accent/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35 sm:size-7.5"
            >
              <Undo2 className="size-3.5" aria-hidden="true" />
            </button>
          </SimpleTooltip>
          <span aria-hidden="true" className="bg-line/70 h-3.5 w-px" />
          <SimpleTooltip content="Làm lại (Ctrl+Y)">
            <button
              type="button"
              aria-label="Làm lại"
              disabled={!canRedo || isSaving}
              onClick={onRedo}
              className="text-fg-muted hover:bg-drive-surface hover:text-fg focus-visible:ring-accent/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35 sm:size-7.5"
            >
              <Redo2 className="size-3.5" aria-hidden="true" />
            </button>
          </SimpleTooltip>
        </div>

        {onReset ? (
          <SimpleTooltip content="Khôi phục mặc định (mẫu chuẩn Phụ lục 1)">
            <button
              type="button"
              disabled={isSaving}
              onClick={onReset}
              aria-label="Khôi phục mặc định"
              className={cn(
                'border-line/80 bg-drive-surface text-fg hover:bg-surface-2 focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45',
                compactMobile ? 'size-8 px-0' : 'h-8.5 px-3',
              )}
            >
              <MaterialReplayIcon className="text-fg-muted size-3.5 shrink-0" />
              {!compactMobile ? <span className="hidden xl:inline">Khôi phục mặc định</span> : null}
            </button>
          </SimpleTooltip>
        ) : null}

        {onOpenImportTemplate ? (
          <SimpleTooltip content="Chọn phôi từ Thư viện mẫu">
            <button
              type="button"
              disabled={importTemplateDisabled || isSaving}
              onClick={onOpenImportTemplate}
              aria-label="Chọn phôi từ Thư viện mẫu"
              className={cn(
                'border-line/80 bg-drive-surface text-fg hover:bg-surface-2 focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-45',
                compactMobile ? 'size-8 px-0' : 'h-8.5 px-3',
              )}
            >
              <MaterialLibraryBooksIcon className="text-drive-blue size-3.5 shrink-0" />
              {!compactMobile ? <span className="hidden lg:inline">Phôi mẫu</span> : null}
            </button>
          </SimpleTooltip>
        ) : null}
      </>
    );
  };

  return (
    <header className="border-line/70 bg-drive-surface text-fg shrink-0 border-b print:hidden">
      {/* Hàng 1: Đóng, tiêu đề + nút chính (mobile) / toàn bộ thanh công cụ (desktop) */}
      <div className="flex h-13 items-center justify-between gap-2 px-2.5 sm:h-14 sm:gap-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình chỉnh sửa toàn màn hình"
            title="Đóng (Esc)"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <MaterialCloseIcon className="size-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <h2 title={title} className="text-fg truncate text-sm leading-tight font-semibold">
                {title}
              </h2>
              {!editable ? (
                <SimpleTooltip content={readOnlyHint || 'Phiên bản đang ở chế độ chỉ xem'}>
                  <span className="border-warn/30 bg-warn-soft text-warn inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap">
                    <MaterialLockIcon className="size-3 shrink-0" />
                    <span>Chỉ xem</span>
                  </span>
                </SimpleTooltip>
              ) : null}
            </div>
            <p className="text-fg-muted mt-0.5 truncate text-[11px] leading-tight sm:text-xs">
              <span className="sm:hidden">{blockCount} mục</span>
              <span className="hidden sm:inline">
                Khổ A4 chuẩn · {blockCount} mục nội dung{editable ? ' · Chỉnh sửa trực tiếp' : ''}
              </span>
            </p>
          </div>
        </div>

        {/* Mobile Row 1 Right: luôn hiện trọn Lưu & Kích hoạt (không bị cắt mép) */}
        <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
          {!editable ? renderKeepPaperWhiteToggle(true) : null}
          {!editable ? renderSampleToggle(true) : null}
          {renderSaveButton(true)}
          {renderPrimaryAction(true)}
        </div>

        {/* Desktop Right: toàn bộ công cụ trên 1 hàng */}
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          {renderZoomControl(false)}
          {renderEditTools(false)}
          {renderKeepPaperWhiteToggle(false)}
          {renderSampleToggle(false)}
          {renderSaveButton(false)}
          {renderPrimaryAction(false)}
        </div>
      </div>

      {/* Mobile Row 2: thanh tiện ích phụ gọn, tự cuộn ngang nếu màn rất hẹp */}
      {editable || zoom ? (
        <div className="border-line/55 bg-surface-2/45 flex [scrollbar-width:none] items-center justify-between gap-2 overflow-x-auto border-t px-2.5 py-1.5 sm:hidden [&::-webkit-scrollbar]:hidden">
          <div className="flex shrink-0 items-center gap-1.5">{renderEditTools(true)}</div>
          <div className="flex shrink-0 items-center gap-1.5">
            {renderZoomControl(true)}
            {editable ? renderKeepPaperWhiteToggle(true) : null}
            {editable ? renderSampleToggle(true) : null}
          </div>
        </div>
      ) : null}
    </header>
  );
}
