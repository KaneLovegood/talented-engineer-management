'use client';

import React, { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  MobileDocumentControls,
  type MobileDocumentLayoutMode,
} from '@/components/ui/a4-mobile-viewport';
import {
  FullscreenDocumentHeader,
  type FullscreenDocumentTab,
} from '@/components/ui/fullscreen-document-header';
import { isCompanionFullViewOverlayOpen } from '@/features/companion-panel/lib/companion-full-view';
import { A4_WIDTH_PX, type A4MobileZoomVM } from '@/hooks/use-a4-mobile-zoom';
import { cn } from '@/lib/utils';

export type { FullscreenDocumentTab };

export interface FullscreenDocumentModalProps {
  activeTab?: string;
  allowReflow?: boolean;
  badge?: ReactNode;
  children: ReactNode;
  closeOnBackdropClick?: boolean;
  exportDisabled?: boolean;
  exportLabel?: string;
  extraOverlays?: ReactNode;
  isExportingPdf?: boolean;
  isOpen: boolean;
  keepPaperWhite?: boolean;
  layoutMode?: MobileDocumentLayoutMode;
  modalId?: string;
  onClose: () => void;
  onExportPdf?: () => void;
  onKeepPaperWhiteChange?: (value: boolean) => void;
  onLayoutModeChange?: (mode: MobileDocumentLayoutMode) => void;
  onPrint?: () => void;
  onTabChange?: (tabId: string) => void;
  pageOrientation?: 'portrait' | 'landscape';
  printZoneId?: string;
  printZoneRef?: RefObject<HTMLDivElement | null>;
  subtitle?: string;
  suppressEscapeClose?: boolean;
  tabs?: FullscreenDocumentTab[];
  title: string;
  viewportClassName?: string;
  viewportRef?: RefObject<HTMLDivElement | null>;
  zoom?: A4MobileZoomVM;
}

function hasDialogAboveElement(rootEl: HTMLElement | null): boolean {
  if (!rootEl) {
    return false;
  }
  const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
  for (const dialog of dialogs) {
    if (dialog === rootEl || rootEl.contains(dialog)) {
      continue;
    }
    if (rootEl.compareDocumentPosition(dialog) & Node.DOCUMENT_POSITION_FOLLOWING) {
      return true;
    }
  }
  return false;
}

/**
 * Wraps an A4-proportioned (794px) sheet inside the fullscreen stage with pinch/button scale
 * and optional "Giữ màu giấy" (`kstn-paper-light`) isolation.
 */
export function FullscreenA4Stage({
  children,
  className,
  documentWidth = A4_WIDTH_PX,
  keepPaperWhite = false,
  zoom,
}: {
  children: ReactNode;
  className?: string;
  documentWidth?: number;
  keepPaperWhite?: boolean;
  zoom: A4MobileZoomVM;
}) {
  return (
    <div
      className={cn(
        'kstn-preview-modal-zoom-container kstn-a4-mobile-sizer relative mx-auto',
        className,
      )}
      style={
        zoom.shouldScale
          ? {
              height: zoom.scaledHeight ? `${zoom.scaledHeight}px` : undefined,
              width: `${zoom.scaledWidth}px`,
            }
          : { width: `${documentWidth}px`, maxWidth: '100%' }
      }
    >
      <div
        ref={zoom.contentRef}
        className={cn(
          'kstn-preview-modal-zoom-stage kstn-a4-mobile-stage',
          keepPaperWhite && 'kstn-paper-light',
        )}
        style={
          zoom.shouldScale
            ? {
                transform: `scale(${zoom.effectiveScale})`,
                transformOrigin: 'top left',
                transition: zoom.isPinching ? 'none' : 'transform 160ms ease-out',
                width: `${documentWidth}px`,
              }
            : { width: `${documentWidth}px`, maxWidth: '100%' }
        }
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Shared Google Drive Material 3 Expressive fullscreen document viewer shell.
 * Modeled after `CanvasFullscreenPreviewModal` so application letters, study plans,
 * and candidate dossiers render via Portal over `document.body` without getting clipped
 * by `DriveSheetMain` scroll sheets.
 */
export function FullscreenDocumentModal({
  activeTab,
  allowReflow = false,
  badge,
  children,
  closeOnBackdropClick = true,
  exportDisabled = false,
  exportLabel = 'Tải file PDF',
  extraOverlays,
  isExportingPdf = false,
  isOpen,
  keepPaperWhite = false,
  layoutMode = 'print',
  modalId: explicitModalId,
  onClose,
  onExportPdf,
  onKeepPaperWhiteChange,
  onLayoutModeChange,
  onPrint,
  onTabChange,
  pageOrientation = 'portrait',
  printZoneId: explicitPrintZoneId,
  printZoneRef: externalPrintZoneRef,
  subtitle,
  suppressEscapeClose = false,
  tabs,
  title,
  viewportClassName,
  viewportRef,
  zoom,
}: FullscreenDocumentModalProps) {
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const internalViewportRef = useRef<HTMLDivElement | null>(null);
  const internalPrintZoneRef = useRef<HTMLDivElement | null>(null);
  const resolvedViewportRef = viewportRef ?? internalViewportRef;
  const resolvedPrintZoneRef = externalPrintZoneRef ?? internalPrintZoneRef;
  const uid = useId().replace(/[:]/g, '_');
  const modalId = explicitModalId ?? `fullscreen-doc-modal-${uid}`;
  const printZoneId = explicitPrintZoneId ?? `fullscreen-doc-print-${uid}`;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (
        suppressEscapeClose ||
        event.defaultPrevented ||
        isCompanionFullViewOverlayOpen() ||
        hasDialogAboveElement(rootRef.current)
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose, suppressEscapeClose]);

  if (!isOpen || !mounted || typeof document === 'undefined') {
    return null;
  }

  const isLandscape = pageOrientation === 'landscape';
  const printPageWidthMm = isLandscape ? '297mm' : '210mm';
  const showHeaderZoom = layoutMode === 'print' ? zoom : undefined;

  const modalNode = (
    <div
      ref={rootRef}
      id={modalId}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-companion-full-view=""
      className="bg-surface-2 text-fg dark:bg-drive-bg fixed inset-0 z-[130] flex flex-col"
    >
      <FullscreenDocumentHeader
        activeTab={activeTab}
        badge={badge}
        exportDisabled={exportDisabled}
        exportLabel={exportLabel}
        isExportingPdf={isExportingPdf}
        keepPaperWhite={keepPaperWhite}
        onClose={onClose}
        onExportPdf={onExportPdf}
        onKeepPaperWhiteChange={onKeepPaperWhiteChange}
        onPrint={onPrint}
        onTabChange={onTabChange}
        subtitle={subtitle}
        tabs={tabs}
        title={title}
        zoom={showHeaderZoom}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            ref={resolvedViewportRef}
            onMouseDown={(event) => {
              if (
                closeOnBackdropClick &&
                (event.target === resolvedViewportRef.current ||
                  event.target === resolvedPrintZoneRef.current)
              ) {
                onClose();
              }
            }}
            className={cn(
              'kstn-preview-modal-viewport relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pt-3 sm:px-6 sm:pt-7',
              zoom?.isCompact ? 'pb-20' : 'pb-6 md:pb-10',
              zoom?.isHorizontallyZoomed ? 'overflow-x-auto' : 'overflow-x-hidden',
              viewportClassName,
            )}
          >
            <div
              ref={resolvedPrintZoneRef}
              id={printZoneId}
              className="kstn-a4-print-zone mx-auto w-full"
            >
              {children}
            </div>
          </div>

          {zoom?.isCompact ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3 md:hidden print:hidden">
              <MobileDocumentControls
                allowReflow={allowReflow}
                canZoomIn={zoom.canZoomIn}
                canZoomOut={zoom.canZoomOut}
                className="pointer-events-auto"
                displayPercent={zoom.displayPercent}
                isFitMode={zoom.isFitMode}
                layoutMode={layoutMode}
                onLayoutModeChange={onLayoutModeChange}
                onResetToFit={zoom.resetToFit}
                onZoomIn={zoom.zoomIn}
                onZoomOut={zoom.zoomOut}
                tone="light"
              />
            </div>
          ) : null}
        </div>
      </div>

      <style>{`
        @media print {
          @page {
            size: A4 ${pageOrientation};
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
            background: #ffffff !important;
            display: block !important;
            overflow: visible !important;
            z-index: 99999 !important;
          }
          #${modalId} header,
          #${modalId} nav,
          #${modalId} .print\\:hidden {
            display: none !important;
          }
          #${modalId} .kstn-preview-modal-viewport,
          #${modalId} .kstn-preview-modal-zoom-container,
          #${modalId} .kstn-preview-modal-zoom-stage {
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
            width: ${printPageWidthMm} !important;
            max-width: ${printPageWidthMm} !important;
            margin: 0 auto !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            color: #191c1e !important;
            color-scheme: light !important;
            transform: none !important;
            display: block !important;
          }
          #${printZoneId} .hidden {
            display: none !important;
          }
          #${printZoneId} article,
          #${printZoneId} .kstn-a4-paper {
            width: ${printPageWidthMm} !important;
            max-width: ${printPageWidthMm} !important;
            min-height: auto !important;
            margin: 0 auto !important;
            padding: 12mm 16mm !important;
            box-sizing: border-box !important;
            border: none !important;
            box-shadow: none !important;
            background: #ffffff !important;
            color: #191c1e !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
        }
      `}</style>
    </div>
  );

  return (
    <>
      {createPortal(modalNode, document.body)}
      {extraOverlays}
    </>
  );
}
