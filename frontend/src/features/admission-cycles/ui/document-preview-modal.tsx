'use client';

import {
  Download,
  FileText,
  LoaderCircle,
  Printer,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { MobileDocumentControls } from '@/components/ui/a4-mobile-viewport';
import { Button } from '@/components/ui/button';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { isCompanionFullViewOverlayOpen } from '@/features/companion-panel/lib/companion-full-view';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';
import { notification } from '@/lib/notification';

export interface DocumentPreviewModalProps {
  children: React.ReactNode;
  exportFileName?: string;
  icon?: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  subtitle?: string;
  title: string;
}

export function DocumentPreviewModal({
  children,
  exportFileName = 'Tai_lieu.pdf',
  icon,
  isOpen,
  onClose,
  subtitle,
  title,
}: DocumentPreviewModalProps) {
  const [mounted, setMounted] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const printZoneRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const printId = useId().replace(/[:]/g, '_');
  const printZoneId = `kstn-doc-print-zone-${printId}`;
  const modalId = `document-preview-modal-${printId}`;

  const zoom = useA4MobileZoom({
    documentWidth: A4_WIDTH_PX,
    enabled: isOpen && mounted,
    resetKey: isOpen ? 1 : 0,
    viewportRef,
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  // Handle ESC key to close modal + clean scroll lock restoration
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !isCompanionFullViewOverlayOpen()) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen, onClose]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = async () => {
    if (!printZoneRef.current) {
      return;
    }
    setIsExporting(true);
    try {
      const res = await exportApplicationAndStudyPlanPdf([printZoneRef.current], exportFileName);
      res.download();
      notification.success('Đã tải xuống file PDF thành công!');
    } catch (err: any) {
      notification.error(err?.message || 'Không thể xuất file PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!isOpen || !mounted || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      id={modalId}
      role="dialog"
      aria-modal="true"
      data-companion-full-view=""
      className="fixed inset-0 z-[100] flex flex-col bg-slate-900/85 backdrop-blur-xs transition-opacity duration-200"
    >
      {/* Top Header Toolbar */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-700 bg-slate-900 px-3 py-2.5 text-white sm:gap-3 sm:px-6 sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          <div className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-rose-600/20 text-rose-400 sm:flex">
            {icon || <FileText className="size-5" />}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-white sm:text-base" title={title}>
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-xs text-slate-400" title={subtitle}>
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Desktop Zoom Controls (mobile uses floating Google Docs bottom pill) */}
          <div className="hidden items-center rounded-lg border border-slate-700 bg-slate-800 p-0.5 text-xs text-slate-300 md:flex">
            <button
              type="button"
              onClick={zoom.zoomOut}
              disabled={!zoom.canZoomOut}
              className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title="Thu nhỏ (-)"
              aria-label="Thu nhỏ"
            >
              <ZoomOut className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={zoom.resetToFit}
              className="min-w-[44px] cursor-pointer px-1 text-center font-mono text-xs font-semibold text-slate-200 transition-colors hover:text-white"
              title="Nhấp để đặt lại mặc định"
              aria-label="Đặt lại thu phóng mặc định"
            >
              {zoom.displayPercent}%
            </button>

            <button
              type="button"
              onClick={zoom.zoomIn}
              disabled={!zoom.canZoomIn}
              className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title="Phóng to (+)"
              aria-label="Phóng to"
            >
              <ZoomIn className="size-3.5" />
            </button>

            <div className="mx-0.5 h-4 w-px bg-slate-700" />

            <button
              type="button"
              onClick={zoom.resetToFit}
              disabled={zoom.isFitMode}
              className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title="Đặt lại về mặc định"
              aria-label="Đặt lại về mặc định"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>

          {/* Nút In trang */}
          <Button
            type="button"
            variant="outline"
            onClick={handlePrint}
            aria-label="In trang"
            title="In trang"
            className="h-8.5 border-slate-700 bg-slate-800 px-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white sm:h-9 sm:px-3"
          >
            <Printer className="size-3.5 sm:mr-1.5" />
            <span className="hidden sm:inline">In trang</span>
          </Button>

          {/* Nút Tải file PDF */}
          <Button
            type="button"
            onClick={handleDownload}
            disabled={isExporting}
            className="h-8.5 bg-rose-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-rose-500 sm:h-9 sm:px-4"
          >
            {isExporting ? (
              <>
                <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                <span className="hidden sm:inline">Đang tạo PDF...</span>
                <span className="sm:hidden">PDF...</span>
              </>
            ) : (
              <>
                <Download className="mr-1.5 size-3.5" />
                <span className="hidden sm:inline">Tải file PDF</span>
                <span className="sm:hidden">Tải PDF</span>
              </>
            )}
          </Button>

          {/* Nút đóng X */}
          <button
            type="button"
            onClick={onClose}
            className="ml-0.5 grid size-8.5 cursor-pointer place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-800 hover:text-white sm:ml-1"
            title="Đóng (Esc)"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>
      </header>

      {/* Main Document Scrollable Viewport (Google Docs Mobile auto-fit A4 + pinch/double-tap zoom) */}
      <div
        ref={viewportRef}
        className={`kstn-preview-modal-viewport relative flex-1 overflow-y-auto overscroll-contain bg-slate-900/95 px-3 pt-4 sm:p-8 ${
          zoom.isCompact ? 'pb-20' : 'pb-8'
        } ${zoom.isHorizontallyZoomed ? 'overflow-x-auto' : 'overflow-x-hidden'}`}
      >
        <div
          className="kstn-preview-modal-zoom-container kstn-a4-mobile-sizer relative mx-auto"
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
            className="kstn-preview-modal-zoom-stage kstn-a4-mobile-stage"
            style={
              zoom.shouldScale
                ? {
                    transform: `scale(${zoom.effectiveScale})`,
                    transformOrigin: 'top left',
                    transition: zoom.isPinching ? 'none' : 'transform 0.15s ease-out',
                    width: `${A4_WIDTH_PX}px`,
                  }
                : { width: `${A4_WIDTH_PX}px`, maxWidth: '100%' }
            }
          >
            <div
              ref={printZoneRef}
              id={printZoneId}
              className="kstn-a4-print-zone mx-auto w-full text-slate-900"
            >
              {children}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Mobile Zoom Pill */}
      {zoom.isCompact && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-3 md:hidden print:hidden">
          <MobileDocumentControls
            canZoomIn={zoom.canZoomIn}
            canZoomOut={zoom.canZoomOut}
            className="pointer-events-auto"
            displayPercent={zoom.displayPercent}
            isFitMode={zoom.isFitMode}
            onResetToFit={zoom.resetToFit}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            tone="dark"
          />
        </div>
      )}

      {/* Global Print Stylesheet for this document preview */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          *, *::before, *::after {
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
          }
          ::-webkit-scrollbar {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #${printZoneId},
          #${printZoneId} * {
            visibility: visible !important;
          }
          #${modalId} {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            display: block !important;
            overflow: visible !important;
            backdrop-filter: none !important;
            z-index: 99999 !important;
          }
          #${modalId} header {
            display: none !important;
          }
          .kstn-preview-modal-viewport,
          .kstn-preview-modal-zoom-container,
          .kstn-preview-modal-zoom-stage {
            position: static !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: none !important;
            height: auto !important;
            min-height: 0 !important;
            transform: none !important;
            overflow: visible !important;
            display: block !important;
            background: transparent !important;
            box-shadow: none !important;
          }
          #${printZoneId} {
            position: relative !important;
            left: 0 !important;
            top: 0 !important;
            width: 210mm !important;
            max-width: 210mm !important;
            margin: 0 auto !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            transform: none !important;
            display: block !important;
          }
          #${printZoneId} article,
          #${printZoneId} .kstn-a4-paper {
            width: 210mm !important;
            max-width: 210mm !important;
            min-height: auto !important;
            margin: 0 auto !important;
            padding: 12mm 16mm !important;
            box-sizing: border-box !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
        }
      `}</style>
    </div>,
    document.body,
  );
}
