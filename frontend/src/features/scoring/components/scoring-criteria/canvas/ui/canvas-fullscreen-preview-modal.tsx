'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  MobileDocumentControls,
  type MobileDocumentLayoutMode,
} from '@/components/ui/a4-mobile-viewport';
import { isCompanionFullViewOverlayOpen } from '@/features/companion-panel/lib/companion-full-view';
import type { CanvasHeaderPrimaryAction } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { CanvasEditorHeader } from '@/features/scoring/components/scoring-criteria/canvas/ui/canvas-editor-header';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';
import { cn } from '@/lib/utils';

export function hasModalDialogAboveFullscreen(): boolean {
  if (isCompanionFullViewOverlayOpen()) {
    return true;
  }
  const root = document.querySelector('[data-canvas-fullscreen-root="true"]');
  if (!root) {
    return false;
  }
  const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
  for (const dialog of dialogs) {
    if (dialog === root || root.contains(dialog)) {
      continue;
    }
    if (root.compareDocumentPosition(dialog) & Node.DOCUMENT_POSITION_FOLLOWING) {
      return true;
    }
  }
  return false;
}

export interface CanvasFullscreenSidebarSlotContext {
  isCompact: boolean;
  layoutMode: MobileDocumentLayoutMode;
  onToggleLayoutMode: () => void;
}

export interface CanvasFullscreenPreviewModalProps {
  blockCount: number;
  canRedo?: boolean;
  canUndo?: boolean;
  editable?: boolean;
  importTemplateDisabled?: boolean;
  initialPreviewWithSample: boolean;
  isPreviewWithSampleOverride?: boolean;
  isSaving?: boolean;
  keepPaperWhiteOverride?: boolean;
  onClearSelection?: () => void;
  onClose: () => void;
  onKeepPaperWhiteChange?: (value: boolean) => void;
  onOpenImportTemplate?: () => void;
  onPreviewWithSampleChange?: (value: boolean) => void;
  onRedo?: () => void;
  onReset?: () => void;
  onSave?: () => void;
  onUndo?: () => void;
  primaryAction?: CanvasHeaderPrimaryAction;
  readOnlyHint?: string;
  renderDocument: (options: {
    isPreviewWithSample: boolean;
    keepPaperWhite: boolean;
    layoutMode: MobileDocumentLayoutMode;
  }) => ReactNode;
  shouldSuppressEscapeClose?: () => boolean;
  /** Thanh công cụ & ngăn chỉnh sửa gắn cạnh phải (desktop) và thanh đáy đồng nhất (mobile). */
  sidebarSlot?: ReactNode | ((ctx: CanvasFullscreenSidebarSlotContext) => ReactNode);
  title?: string;
}

/**
 * Full-viewport workspace cho mẫu đơn A4, tự thích ứng Sáng/Tối và thân thiện điện thoại:
 * - Desktop: chia 2 cột (tờ A4 bên trái + ngăn công cụ gắn cạnh phải không bao giờ che nội dung).
 * - Điện thoại: mặc định mở chế độ Đọc di động dễ đọc, header 2 hàng gọn không cắt nút,
 *   và 1 thanh công cụ gắn đáy duy nhất (không chồng nhiều thanh nổi che văn bản).
 */
export function CanvasFullscreenPreviewModal({
  blockCount,
  canRedo = false,
  canUndo = false,
  editable = false,
  importTemplateDisabled = false,
  initialPreviewWithSample,
  isPreviewWithSampleOverride,
  isSaving = false,
  keepPaperWhiteOverride,
  onClearSelection,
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
  renderDocument,
  shouldSuppressEscapeClose,
  sidebarSlot,
  title = 'Xem trước mẫu đơn',
}: CanvasFullscreenPreviewModalProps) {
  const [internalPreviewWithSample, setInternalPreviewWithSample] =
    useState(initialPreviewWithSample);
  const [internalKeepPaperWhite, setInternalKeepPaperWhite] = useState(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        localStorage.getItem('kstn.canvas.keepPaperWhite') === 'true'
      );
    } catch {
      return false;
    }
  });
  const [mobileLayoutMode, setMobileLayoutMode] = useState<MobileDocumentLayoutMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'print',
  );
  const stageRef = useRef<HTMLDivElement | null>(null);

  const isPreviewWithSample = isPreviewWithSampleOverride ?? internalPreviewWithSample;
  const keepPaperWhite = keepPaperWhiteOverride ?? internalKeepPaperWhite;
  const setKeepPaperWhite = (nextValue: boolean) => {
    try {
      localStorage.setItem('kstn.canvas.keepPaperWhite', String(nextValue));
    } catch {
      // ignore storage quota / privacy mode errors
    }
    if (onKeepPaperWhiteChange) {
      onKeepPaperWhiteChange(nextValue);
    } else {
      setInternalKeepPaperWhite(nextValue);
    }
  };
  const setIsPreviewWithSample = (nextValue: boolean) => {
    if (onPreviewWithSampleChange) {
      onPreviewWithSampleChange(nextValue);
    } else {
      setInternalPreviewWithSample(nextValue);
    }
  };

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

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      if (hasModalDialogAboveFullscreen()) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (shouldSuppressEscapeClose?.()) {
        return;
      }
      onClose();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose, shouldSuppressEscapeClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  const effectiveLayoutMode: MobileDocumentLayoutMode = zoom.isCompact ? mobileLayoutMode : 'print';
  const sidebarContext: CanvasFullscreenSidebarSlotContext = {
    isCompact: zoom.isCompact,
    layoutMode: effectiveLayoutMode,
    onToggleLayoutMode: () =>
      setMobileLayoutMode((prev) => (prev === 'mobile' ? 'print' : 'mobile')),
  };
  const resolvedSidebar =
    typeof sidebarSlot === 'function' ? sidebarSlot(sidebarContext) : sidebarSlot;
  const hasSidebarSlot = Boolean(resolvedSidebar);

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-canvas-fullscreen-root="true"
      data-companion-full-view=""
      className="bg-surface-2 text-fg dark:bg-drive-bg fixed inset-0 z-[130] flex flex-col"
    >
      <CanvasEditorHeader
        blockCount={blockCount}
        canRedo={canRedo}
        canUndo={canUndo}
        editable={editable}
        importTemplateDisabled={importTemplateDisabled}
        isPreviewWithSample={isPreviewWithSample}
        isSaving={isSaving}
        keepPaperWhite={keepPaperWhite}
        onClose={onClose}
        onKeepPaperWhiteChange={setKeepPaperWhite}
        onOpenImportTemplate={onOpenImportTemplate}
        onPreviewWithSampleChange={setIsPreviewWithSample}
        onRedo={onRedo}
        onReset={onReset}
        onSave={onSave}
        onUndo={onUndo}
        primaryAction={primaryAction}
        readOnlyHint={readOnlyHint}
        title={title}
        zoom={
          effectiveLayoutMode === 'print'
            ? {
                canZoomIn: zoom.canZoomIn,
                canZoomOut: zoom.canZoomOut,
                displayPercent: zoom.displayPercent,
                isCompact: zoom.isCompact,
                onResetToFit: zoom.resetToFit,
                onZoomIn: zoom.zoomIn,
                onZoomOut: zoom.zoomOut,
              }
            : undefined
        }
      />

      {/* Split Workspace: Desktop chia trái/phải; Mobile xếp dọc với thanh đáy đồng nhất */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            ref={stageRef}
            onMouseDown={(event) => {
              if (event.target !== event.currentTarget) {
                return;
              }
              if (editable) {
                onClearSelection?.();
              } else {
                onClose();
              }
            }}
            className={cn(
              'relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 pt-3 sm:px-6 sm:pt-7',
              zoom.isCompact && !hasSidebarSlot ? 'pb-20' : 'pb-6 md:pb-10',
              zoom.isHorizontallyZoomed ? 'overflow-x-auto' : 'overflow-x-hidden',
            )}
          >
            {effectiveLayoutMode === 'mobile' ? (
              <div className="mx-auto w-full max-w-2xl">
                {renderDocument({ isPreviewWithSample, keepPaperWhite, layoutMode: 'mobile' })}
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
                  {renderDocument({ isPreviewWithSample, keepPaperWhite, layoutMode: 'print' })}
                </div>
              </div>
            )}
          </div>

          {/* Chỉ hiện thanh nổi khi không có thanh công cụ đáy (chế độ chỉ xem / bật dữ liệu mẫu) */}
          {zoom.isCompact && !hasSidebarSlot ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center px-3 print:hidden">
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
              />
            </div>
          ) : null}
        </div>

        {/* Desktop: ngăn & thanh công cụ cạnh phải; Mobile: thanh công cụ gắn đáy + bottom sheet */}
        {resolvedSidebar}
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}
