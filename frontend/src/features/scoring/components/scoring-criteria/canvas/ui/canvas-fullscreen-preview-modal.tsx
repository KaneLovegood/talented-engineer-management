'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  MobileDocumentControls,
  type MobileDocumentLayoutMode,
} from '@/components/ui/a4-mobile-viewport';
import { MaterialAutoAwesomeIcon, MaterialCloseIcon } from '@/components/ui/material-icons';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';
import { cn } from '@/lib/utils';

export interface CanvasFullscreenPreviewModalProps {
  blockCount: number;
  initialPreviewWithSample: boolean;
  onClose: () => void;
  renderDocument: (options: {
    isPreviewWithSample: boolean;
    layoutMode: MobileDocumentLayoutMode;
  }) => ReactNode;
  title?: string;
}

/**
 * Full-viewport Google Drive-style Lightbox for previewing the A4 application form canvas
 * cleanly in read-only mode with sample-data toggle, Print Layout A4 auto-fit, zoom, and
 * Mobile Reading Reflow controls.
 */
export function CanvasFullscreenPreviewModal({
  blockCount,
  initialPreviewWithSample,
  onClose,
  renderDocument,
  title = 'Xem trước mẫu đơn',
}: CanvasFullscreenPreviewModalProps) {
  const [isPreviewWithSample, setIsPreviewWithSample] = useState(initialPreviewWithSample);
  const [mobileLayoutMode, setMobileLayoutMode] = useState<MobileDocumentLayoutMode>('print');
  const stageRef = useRef<HTMLDivElement | null>(null);

  const zoom = useA4MobileZoom({
    documentWidth: A4_WIDTH_PX,
    enabled: mobileLayoutMode === 'print',
    viewportRef: stageRef,
  });

  useEffect(() => {
    if (!zoom.isCompact && zoom.availableWidth > 0 && mobileLayoutMode === 'mobile') {
      setMobileLayoutMode('print');
    }
  }, [mobileLayoutMode, zoom.availableWidth, zoom.isCompact]);

  // Preserve outer body overflow so nested modals (e.g. TemplateLibraryDetailModal) stay locked on close
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
    };
  }, []);

  // Capture Escape first so closing fullscreen preview never dismisses an underlying modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  const effectiveLayoutMode: MobileDocumentLayoutMode = zoom.isCompact ? mobileLayoutMode : 'print';

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[130] flex flex-col bg-slate-950/88 backdrop-blur-[2px]"
    >
      {/* Slim Google Drive Top Bar (56px) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/75 px-3 text-white sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem toàn màn hình"
            title="Đóng (Esc)"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
          >
            <MaterialCloseIcon className="size-5" />
          </button>

          <div className="min-w-0">
            <h2 title={title} className="truncate text-sm leading-tight font-semibold text-white">
              {title}
            </h2>
            <p className="mt-0.5 truncate text-xs leading-tight text-slate-400">
              Khổ A4 chuẩn · {blockCount} khối nội dung
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-pressed={isPreviewWithSample}
            onClick={() => setIsPreviewWithSample((prev) => !prev)}
            title={
              isPreviewWithSample
                ? 'Ẩn dữ liệu sinh viên mẫu để xem biến trường gốc'
                : 'Hiển thị dữ liệu sinh viên mẫu trên tờ đơn'
            }
            className={cn(
              'inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs leading-none whitespace-nowrap transition-colors sm:px-3.5',
              isPreviewWithSample
                ? 'border-[#7FCFFF]/30 bg-[#004A77] font-semibold text-[#C2E7FF] hover:bg-[#005A91]'
                : 'border-white/15 bg-white/10 font-medium text-slate-100 hover:bg-white/18',
            )}
          >
            <MaterialAutoAwesomeIcon
              className={cn(
                'size-4 shrink-0',
                isPreviewWithSample ? 'text-[#C2E7FF]' : 'text-amber-300',
              )}
            />
            <span className="sm:hidden">{isPreviewWithSample ? 'Ẩn mẫu' : 'Hiện mẫu'}</span>
            <span className="hidden sm:inline">
              {isPreviewWithSample ? 'Tắt dữ liệu mẫu' : 'Bật dữ liệu mẫu'}
            </span>
          </button>
        </div>
      </header>

      {/* Full-Height Document Stage */}
      <div
        ref={stageRef}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
        className={cn(
          'relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-4 sm:px-6 sm:pt-7',
          zoom.isCompact ? 'pb-20' : 'pb-8',
          zoom.isHorizontallyZoomed ? 'overflow-x-auto' : 'overflow-x-hidden',
        )}
      >
        {effectiveLayoutMode === 'mobile' ? (
          <div className="mx-auto w-full max-w-2xl">
            {renderDocument({ isPreviewWithSample, layoutMode: 'mobile' })}
          </div>
        ) : (
          <div
            className="kstn-a4-mobile-sizer relative mx-auto"
            style={
              zoom.shouldScale
                ? {
                    height: zoom.scaledHeight ? `${zoom.scaledHeight}px` : undefined,
                    width: `${zoom.scaledWidth}px`,
                  }
                : { width: `${A4_WIDTH_PX}px`, maxWidth: '100%' }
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
                      width: `${A4_WIDTH_PX}px`,
                    }
                  : { width: `${A4_WIDTH_PX}px`, maxWidth: '100%' }
              }
            >
              {renderDocument({ isPreviewWithSample, layoutMode: 'print' })}
            </div>
          </div>
        )}
      </div>

      {/* Floating Google Docs Mobile Control Bar (Print Layout A4 ↔ Mobile Reflow + Zoom) */}
      {zoom.isCompact ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-3 print:hidden">
          <MobileDocumentControls
            allowReflow
            canZoomIn={zoom.canZoomIn}
            canZoomOut={zoom.canZoomOut}
            className="pointer-events-auto"
            displayPercent={zoom.displayPercent}
            isFitMode={zoom.isFitMode}
            layoutMode={effectiveLayoutMode}
            onLayoutModeChange={setMobileLayoutMode}
            onResetToFit={zoom.resetToFit}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            tone="dark"
          />
        </div>
      ) : null}
    </div>
  );

  return createPortal(modalNode, document.body);
}
