'use client';

import { type ReactNode, useEffect } from 'react';

import {
  MaterialDescriptionIcon,
  MaterialSmartphoneIcon,
  MaterialZoomInIcon,
  MaterialZoomOutIcon,
} from '@/components/ui/material-icons';
import { A4_WIDTH_PX, type A4MobileZoomVM, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';
import { cn } from '@/lib/utils';

export type MobileDocumentLayoutMode = 'print' | 'mobile';

export interface MobileDocumentControlsProps {
  allowReflow?: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
  className?: string;
  displayPercent: number;
  isFitMode: boolean;
  layoutMode?: MobileDocumentLayoutMode;
  onLayoutModeChange?: (mode: MobileDocumentLayoutMode) => void;
  onResetToFit: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  tone?: 'dark' | 'light';
}

/**
 * Google Docs Mobile-inspired pill bar for switching Print Layout (A4) ↔ Mobile Reading Reflow
 * and controlling document zoom on narrow screens.
 */
export function MobileDocumentControls({
  allowReflow = false,
  canZoomIn,
  canZoomOut,
  className,
  displayPercent,
  isFitMode,
  layoutMode = 'print',
  onLayoutModeChange,
  onResetToFit,
  onZoomIn,
  onZoomOut,
  tone = 'light',
}: MobileDocumentControlsProps) {
  const isDark = tone === 'dark';
  const isPrintMode = layoutMode === 'print';

  return (
    <div
      role="toolbar"
      aria-label="Điều khiển hiển thị mẫu đơn"
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full border p-1 text-xs backdrop-blur-md select-none print:hidden',
        isDark
          ? 'border-white/15 bg-slate-900/92 text-slate-100 shadow-2xl'
          : 'border-line/85 bg-drive-surface/95 text-fg shadow-md',
        className,
      )}
    >
      {allowReflow && onLayoutModeChange ? (
        <div
          role="group"
          aria-label="Chế độ xem tài liệu"
          className={cn(
            'inline-flex items-center rounded-full p-0.5',
            isDark ? 'bg-white/10' : 'bg-surface-2',
          )}
        >
          <button
            type="button"
            aria-pressed={isPrintMode}
            aria-label="Bố cục in khổ A4"
            title="Bố cục in (khổ A4 chuẩn)"
            onClick={() => onLayoutModeChange('print')}
            className={cn(
              'inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors',
              isPrintMode
                ? isDark
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-fg-muted hover:text-fg',
            )}
          >
            <MaterialDescriptionIcon className="size-3.5 shrink-0" />
            <span>Bố cục in</span>
          </button>
          <button
            type="button"
            aria-pressed={!isPrintMode}
            aria-label="Chế độ đọc di động"
            title="Chế độ đọc di động (chữ dễ đọc, cuộn liền mạch)"
            onClick={() => onLayoutModeChange('mobile')}
            className={cn(
              'inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors',
              !isPrintMode
                ? isDark
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                : isDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-fg-muted hover:text-fg',
            )}
          >
            <MaterialSmartphoneIcon className="size-3.5 shrink-0" />
            <span>Đọc di động</span>
          </button>
        </div>
      ) : null}

      {isPrintMode ? (
        <>
          {allowReflow && onLayoutModeChange ? (
            <span
              aria-hidden="true"
              className={cn('mx-0.5 h-4 w-px shrink-0', isDark ? 'bg-white/15' : 'bg-line/80')}
            />
          ) : null}

          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canZoomOut}
              onClick={onZoomOut}
              aria-label="Thu nhỏ trang"
              title="Thu nhỏ"
              className={cn(
                'grid size-7.5 cursor-pointer place-items-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-35',
                isDark
                  ? 'text-slate-200 hover:bg-white/15 hover:text-white'
                  : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
              )}
            >
              <MaterialZoomOutIcon className="size-4" />
            </button>

            <button
              type="button"
              onClick={onResetToFit}
              title="Đặt lại vừa bề rộng màn hình"
              aria-label={
                isFitMode
                  ? `Đang vừa màn hình (${displayPercent}%)`
                  : `Thu phóng ${displayPercent}%, bấm để vừa màn hình`
              }
              className={cn(
                'min-w-[44px] cursor-pointer rounded-full px-2 py-1 text-center font-mono text-[11px] font-semibold tabular-nums transition-colors',
                isDark ? 'text-slate-100 hover:bg-white/15' : 'text-fg hover:bg-surface-2',
              )}
            >
              {isFitMode ? 'Vừa' : `${displayPercent}%`}
            </button>

            <button
              type="button"
              disabled={!canZoomIn}
              onClick={onZoomIn}
              aria-label="Phóng to trang"
              title="Phóng to"
              className={cn(
                'grid size-7.5 cursor-pointer place-items-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-35',
                isDark
                  ? 'text-slate-200 hover:bg-white/15 hover:text-white'
                  : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
              )}
            >
              <MaterialZoomInIcon className="size-4" />
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export interface A4MobileViewportProps {
  allowReflow?: boolean;
  children: ReactNode;
  className?: string;
  documentWidth?: number;
  enabled?: boolean;
  externalZoom?: A4MobileZoomVM;
  hideControls?: boolean;
  layoutMode?: MobileDocumentLayoutMode;
  onLayoutModeChange?: (mode: MobileDocumentLayoutMode) => void;
  resetKey?: string | number;
  /** Optional outer visual frame wrapping only the scaled document stage (keeps controls bar outside). */
  stageFrameClassName?: string;
  tone?: 'dark' | 'light';
}

/**
 * Wraps a canonical 794px A4 document so narrow viewports automatically display it proportionally
 * fit-to-width (Google Docs Print Layout) with pinch/double-tap/button zoom and optional Mobile Reflow toggle.
 */
export function A4MobileViewport({
  allowReflow = false,
  children,
  className,
  documentWidth = A4_WIDTH_PX,
  enabled = true,
  externalZoom,
  hideControls = false,
  layoutMode = 'print',
  onLayoutModeChange,
  resetKey,
  stageFrameClassName,
  tone = 'light',
}: A4MobileViewportProps) {
  const internalZoom = useA4MobileZoom({
    documentWidth,
    enabled: !externalZoom && enabled && layoutMode === 'print',
    resetKey,
  });
  const zoom = externalZoom ?? internalZoom;

  useEffect(() => {
    if (!zoom.isCompact && zoom.availableWidth > 0 && layoutMode === 'mobile') {
      onLayoutModeChange?.('print');
    }
  }, [layoutMode, onLayoutModeChange, zoom.availableWidth, zoom.isCompact]);

  const showBar = !hideControls && zoom.isCompact;

  const viewportStage = (
    <div
      ref={zoom.viewportRef}
      className={cn(
        'kstn-a4-mobile-viewport w-full min-w-0 print:overflow-visible',
        zoom.isHorizontallyZoomed ? 'overflow-x-auto pb-2' : 'overflow-x-hidden',
      )}
    >
      <div
        className="kstn-a4-mobile-sizer relative mx-auto"
        style={
          zoom.shouldScale
            ? {
                height: zoom.scaledHeight ? `${zoom.scaledHeight}px` : undefined,
                width: `${zoom.scaledWidth}px`,
              }
            : undefined
        }
      >
        <div
          ref={zoom.contentRef}
          className="kstn-a4-mobile-stage"
          style={
            zoom.shouldScale
              ? {
                  transform: `scale(${zoom.effectiveScale})`,
                  transformOrigin: 'top left',
                  transition: zoom.isPinching ? 'none' : 'transform 160ms ease-out',
                  width: `${documentWidth}px`,
                }
              : undefined
          }
        >
          {children}
        </div>
      </div>
    </div>
  );

  return (
    <div className={cn('w-full min-w-0', className)}>
      {showBar ? (
        <div className="mb-2.5 flex justify-center sm:mb-3 print:hidden">
          <MobileDocumentControls
            allowReflow={allowReflow}
            canZoomIn={zoom.canZoomIn}
            canZoomOut={zoom.canZoomOut}
            displayPercent={zoom.displayPercent}
            isFitMode={zoom.isFitMode}
            layoutMode={layoutMode}
            onLayoutModeChange={onLayoutModeChange}
            onResetToFit={zoom.resetToFit}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            tone={tone}
          />
        </div>
      ) : null}

      {stageFrameClassName ? (
        <div className={stageFrameClassName}>{viewportStage}</div>
      ) : (
        viewportStage
      )}
    </div>
  );
}
