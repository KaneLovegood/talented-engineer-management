'use client';

import { Download, LoaderCircle, Printer, Sun } from 'lucide-react';
import React, { type ReactNode } from 'react';

import {
  MaterialCloseIcon,
  MaterialZoomInIcon,
  MaterialZoomOutIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { A4MobileZoomVM } from '@/hooks/use-a4-mobile-zoom';
import { cn } from '@/lib/utils';

export interface FullscreenDocumentTab {
  count?: number;
  icon?: ReactNode;
  id: string;
  label: string;
}

export interface FullscreenDocumentHeaderProps {
  activeTab?: string;
  badge?: ReactNode;
  exportDisabled?: boolean;
  exportLabel?: string;
  isExportingPdf?: boolean;
  keepPaperWhite?: boolean;
  onClose: () => void;
  onExportPdf?: () => void;
  onKeepPaperWhiteChange?: (value: boolean) => void;
  onPrint?: () => void;
  onTabChange?: (tabId: string) => void;
  subtitle?: string;
  tabs?: FullscreenDocumentTab[];
  title: string;
  zoom?: A4MobileZoomVM;
}

/** Slim Material 3 Expressive fullscreen document header matching `CanvasEditorHeader`. */
export function FullscreenDocumentHeader({
  activeTab,
  badge,
  exportDisabled = false,
  exportLabel = 'Tải file PDF',
  isExportingPdf = false,
  keepPaperWhite = false,
  onClose,
  onExportPdf,
  onKeepPaperWhiteChange,
  onPrint,
  onTabChange,
  subtitle,
  tabs,
  title,
  zoom,
}: FullscreenDocumentHeaderProps) {
  const hasTabs = Boolean(tabs && tabs.length > 0 && onTabChange);
  const showKeepPaperWhite = Boolean(onKeepPaperWhiteChange && zoom);
  const hasSecondaryToolbar = Boolean(zoom || showKeepPaperWhite);

  const renderTabs = (compact: boolean) => {
    if (!hasTabs || !tabs || !onTabChange) {
      return null;
    }
    return (
      <div
        role="tablist"
        aria-label="Tài liệu trong hồ sơ"
        className="border-line/75 bg-surface-2/85 inline-flex shrink-0 items-center rounded-full border p-0.5"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'focus-visible:ring-accent/40 inline-flex cursor-pointer items-center gap-1.5 rounded-full text-xs leading-none whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
                compact ? 'h-7 px-2.5' : 'h-7.5 px-3',
                isActive
                  ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold shadow-2xs'
                  : 'text-fg-muted hover:text-fg font-medium',
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 ? (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums',
                    isActive
                      ? 'bg-drive-blue/15 text-drive-blue-on-container'
                      : 'bg-surface-3/80 text-fg-muted',
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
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
            onClick={zoom.zoomOut}
            className="text-fg-muted hover:bg-drive-surface hover:text-fg focus-visible:ring-accent/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35 sm:size-7.5"
          >
            <MaterialZoomOutIcon className="size-3.5 sm:size-4" />
          </button>
        </SimpleTooltip>

        <SimpleTooltip content={zoom.isCompact ? 'Đặt lại vừa màn hình' : 'Đặt lại tỷ lệ 100%'}>
          <button
            type="button"
            onClick={zoom.resetToFit}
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
            onClick={zoom.zoomIn}
            className="text-fg-muted hover:bg-drive-surface hover:text-fg focus-visible:ring-accent/40 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35 sm:size-7.5"
          >
            <MaterialZoomInIcon className="size-3.5 sm:size-4" />
          </button>
        </SimpleTooltip>
      </div>
    );
  };

  const renderKeepPaperWhiteToggle = (compactMobile: boolean) => {
    if (!onKeepPaperWhiteChange || !zoom) {
      return null;
    }
    return (
      <SimpleTooltip
        content={
          keepPaperWhite
            ? 'Tắt giữ màu giấy (theo nền sáng/tối của giao diện)'
            : 'Giữ màu giấy trắng và nội dung nền sáng'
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

  const renderPrintButton = (compactMobile: boolean) => {
    if (!onPrint) {
      return null;
    }
    return (
      <SimpleTooltip content="In trang (Ctrl+P)">
        <button
          type="button"
          onClick={onPrint}
          aria-label="In trang"
          className={cn(
            'border-line/80 bg-drive-surface text-fg hover:bg-surface-2 focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none',
            compactMobile ? 'size-8 px-0' : 'h-8.5 px-3',
          )}
        >
          <Printer className="text-fg-muted size-3.5 shrink-0" aria-hidden="true" />
          {!compactMobile ? <span className="hidden md:inline">In trang</span> : null}
        </button>
      </SimpleTooltip>
    );
  };

  const renderExportButton = (compactMobile: boolean) => {
    if (!onExportPdf) {
      return null;
    }
    return (
      <button
        type="button"
        disabled={exportDisabled || isExportingPdf}
        onClick={onExportPdf}
        className={cn(
          'bg-drive-blue hover:bg-drive-blue-hover text-drive-blue-on focus-visible:ring-accent/40 inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full text-xs font-semibold whitespace-nowrap shadow-xs transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
          compactMobile ? 'h-8 px-3' : 'h-8.5 px-3.5',
        )}
      >
        {isExportingPdf ? (
          <>
            <LoaderCircle className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
            <span>{compactMobile ? 'PDF...' : 'Đang tạo PDF...'}</span>
          </>
        ) : (
          <>
            <Download className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{compactMobile ? 'Tải PDF' : exportLabel}</span>
          </>
        )}
      </button>
    );
  };

  return (
    <header className="border-line/70 bg-drive-surface text-fg shrink-0 border-b print:hidden">
      <div className="flex h-13 items-center justify-between gap-2 px-2.5 sm:h-14 sm:gap-3 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem toàn màn hình"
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
              {badge}
            </div>
            {subtitle ? (
              <p
                title={subtitle}
                className="text-fg-muted mt-0.5 truncate text-[11px] leading-tight sm:text-xs"
              >
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
          {renderPrintButton(true)}
          {renderExportButton(true)}
        </div>

        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          {hasTabs ? <div className="hidden lg:inline-flex">{renderTabs(false)}</div> : null}
          {renderZoomControl(false)}
          {renderKeepPaperWhiteToggle(false)}
          {renderPrintButton(false)}
          {renderExportButton(false)}
        </div>
      </div>

      {hasTabs || hasSecondaryToolbar ? (
        <div
          className={cn(
            'border-line/55 bg-surface-2/45 [scrollbar-width:none] items-center justify-between gap-2 overflow-x-auto border-t px-2.5 py-1.5 [&::-webkit-scrollbar]:hidden',
            hasTabs ? 'flex lg:hidden' : 'flex sm:hidden',
          )}
        >
          {hasTabs ? (
            <div className="flex shrink-0 items-center">{renderTabs(true)}</div>
          ) : (
            <span />
          )}
          <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
            {renderZoomControl(true)}
            {renderKeepPaperWhiteToggle(true)}
          </div>
        </div>
      ) : null}
    </header>
  );
}
