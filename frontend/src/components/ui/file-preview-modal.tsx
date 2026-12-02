'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  MaterialCloseIcon,
  MaterialDescriptionIcon,
  MaterialDownloadIcon,
  MaterialPrintIcon,
  MaterialReplayIcon,
  MaterialRotateRightIcon,
  MaterialZoomInIcon,
  MaterialZoomOutIcon,
} from '@/components/ui/material-icons';
import { isCompanionFullViewOverlayOpen } from '@/features/companion-panel/lib/companion-full-view';

export interface PreviewFile {
  fileId?: string;
  mimeType?: string;
  originalName: string;
  sizeBytes?: number;
  url: string;
}

interface FilePreviewModalProps {
  file: PreviewFile | null;
  onClose: () => void;
}

function detectFilePreviewKind(file: PreviewFile): { isImage: boolean; isPdf: boolean } {
  const mime = (file.mimeType ?? '').toLowerCase();
  const isImage =
    mime.startsWith('image/') || /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(file.originalName);
  const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(file.originalName);
  return { isImage, isPdf };
}

function FilePreviewLightboxContent({ file, onClose }: { file: PreviewFile; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const imagePosStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const didDragRef = useRef(false);

  const uid = useId().replace(/[:]/g, '_');
  const modalId = `file-preview-modal-${uid}`;
  const printZoneId = `file-preview-print-${uid}`;

  const { isImage, isPdf } = detectFilePreviewKind(file);
  const isTransformed = zoom !== 1 || rotation !== 0 || position.x !== 0 || position.y !== 0;

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(Number((prev + 0.25).toFixed(2)), 4));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(Number((prev - 0.25).toFixed(2)), 0.25));
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
  }, []);

  const handleRotateCw = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360);
  }, []);

  const handleToggleDoubleClickZoom = useCallback(() => {
    if (!isImage) {
      return;
    }
    if (zoom > 1) {
      setZoom(1);
      setPosition({ x: 0, y: 0 });
    } else {
      setZoom(2);
    }
  }, [isImage, zoom]);

  // Capture-phase keyboard handling + scroll lock matching full-viewport lightbox overlays
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isCompanionFullViewOverlayOpen()) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      } else if (isImage) {
        if (event.key === '+' || event.key === '=') {
          event.preventDefault();
          handleZoomIn();
        } else if (event.key === '-' || event.key === '_') {
          event.preventDefault();
          handleZoomOut();
        } else if (event.key === '0') {
          event.preventDefault();
          handleReset();
        } else if (event.key.toLowerCase() === 'r') {
          event.preventDefault();
          handleRotateCw();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isImage, onClose, handleZoomIn, handleZoomOut, handleReset, handleRotateCw]);

  const handlePointerDown = (event: React.PointerEvent) => {
    didDragRef.current = false;
    if (!isImage || zoom <= 1) {
      return;
    }
    setIsDragging(true);
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    imagePosStartRef.current = { ...position };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // ignore pointer capture error on detached targets
    }
  };

  const handlePointerMove = (event: React.PointerEvent) => {
    if (!isDragging) {
      return;
    }
    const deltaX = event.clientX - dragStartRef.current.x;
    const deltaY = event.clientY - dragStartRef.current.y;
    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
      didDragRef.current = true;
    }
    setPosition({
      x: imagePosStartRef.current.x + deltaX,
      y: imagePosStartRef.current.y + deltaY,
    });
  };

  const handlePointerUp = (event: React.PointerEvent) => {
    if (!isDragging) {
      return;
    }
    setIsDragging(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
  };

  const fileTypeLabel = isImage
    ? 'Tệp hình ảnh minh chứng'
    : isPdf
      ? 'Tài liệu PDF minh chứng'
      : 'Tệp đính kèm';

  const renderImageControls = (compactMobile: boolean) => (
    <div
      className={
        compactMobile
          ? 'pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-white/15 bg-slate-900/90 px-1.5 py-1 text-xs text-slate-200 shadow-lg backdrop-blur-xs'
          : 'hidden items-center gap-0.5 rounded-full border border-white/15 bg-white/10 px-1.5 py-0.5 text-xs text-slate-200 sm:inline-flex'
      }
    >
      <button
        type="button"
        onClick={handleZoomOut}
        disabled={zoom <= 0.25}
        title="Thu nhỏ (-)"
        aria-label="Thu nhỏ"
        className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
      >
        <MaterialZoomOutIcon className="size-4" />
      </button>

      <button
        type="button"
        onClick={handleReset}
        title="Nhấp để đặt lại 100% (Phím 0)"
        aria-label="Đặt lại phóng to 100%"
        className="min-w-[44px] cursor-pointer rounded-full px-1.5 py-0.5 text-center font-mono text-xs font-semibold text-slate-100 tabular-nums transition-colors hover:bg-white/10"
      >
        {Math.round(zoom * 100)}%
      </button>

      <button
        type="button"
        onClick={handleZoomIn}
        disabled={zoom >= 4}
        title="Phóng to (+)"
        aria-label="Phóng to"
        className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
      >
        <MaterialZoomInIcon className="size-4" />
      </button>

      <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-white/15" />

      <button
        type="button"
        onClick={handleRotateCw}
        title="Xoay 90° (Phím R)"
        aria-label="Xoay 90 độ"
        className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
      >
        <MaterialRotateRightIcon className="size-4" />
      </button>

      {isTransformed ? (
        <button
          type="button"
          onClick={handleReset}
          title="Đặt lại góc và kích thước (Phím 0)"
          aria-label="Đặt lại về mặc định"
          className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-200 transition-colors hover:bg-white/15 hover:text-white"
        >
          <MaterialReplayIcon className="size-3.5" />
        </button>
      ) : null}
    </div>
  );

  return (
    <div
      id={modalId}
      role="dialog"
      aria-modal="true"
      aria-label={`Xem trước ${file.originalName}`}
      data-companion-full-view=""
      className="fixed inset-0 z-[155] flex flex-col bg-slate-950/85 backdrop-blur-[2px] select-none"
    >
      {/* Slim Google Drive Top Bar (56px), matching TemplatePreviewLightbox */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-slate-950/75 px-3 text-white sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước"
            title="Đóng (Esc)"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
          >
            <MaterialCloseIcon className="size-5" />
          </button>

          <div className="min-w-0">
            <h2
              title={file.originalName}
              className="truncate text-sm leading-tight font-semibold text-white"
            >
              {file.originalName}
            </h2>
            <p className="mt-0.5 truncate text-xs leading-tight text-slate-400">
              {fileTypeLabel}
              {file.sizeBytes ? ` • ${(file.sizeBytes / 1024).toFixed(1)} KB` : ''}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isImage ? renderImageControls(false) : null}

          {isImage ? (
            <button
              type="button"
              onClick={() => window.print()}
              title="In tệp"
              aria-label="In trang"
              className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/15 hover:text-white sm:px-3"
            >
              <MaterialPrintIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">In trang</span>
            </button>
          ) : null}

          <a
            href={file.url}
            download={file.originalName}
            title="Tải tệp về máy"
            className="bg-drive-blue hover:bg-drive-blue-hover inline-flex h-8.5 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap text-white shadow-xs transition-colors sm:px-4"
          >
            <MaterialDownloadIcon className="size-4 shrink-0" />
            <span>Tải về</span>
          </a>
        </div>
      </header>

      {/* Full-Viewport Content Stage */}
      <div
        className={`relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-3 sm:p-6 ${
          isImage && zoom > 1 ? `touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}` : ''
        }`}
        onClick={(event) => {
          if (event.target === event.currentTarget && !didDragRef.current) {
            onClose();
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {isImage ? (
          <div
            id={printZoneId}
            onDoubleClick={handleToggleDoubleClickZoom}
            className="flex items-center justify-center transition-transform duration-100 ease-out select-none"
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${zoom}) rotate(${rotation}deg)`,
              transformOrigin: 'center center',
            }}
          >
            <img
              src={file.url}
              alt={file.originalName}
              draggable={false}
              className="max-h-[calc(100dvh-7.5rem)] w-auto max-w-full rounded-xl object-contain shadow-2xl sm:max-h-[calc(100dvh-6.5rem)]"
            />
          </div>
        ) : isPdf ? (
          <div className="flex h-[calc(100dvh-5.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-900 shadow-2xl">
            <iframe
              src={file.url}
              title={file.originalName}
              className="h-full w-full flex-1 border-0 bg-white"
            />
          </div>
        ) : (
          <div className="max-w-md rounded-2xl border border-white/15 bg-slate-900/95 p-8 text-center text-white shadow-2xl">
            <MaterialDescriptionIcon className="mx-auto mb-3 size-14 text-slate-400" />
            <p className="text-sm font-semibold text-slate-100">
              Định dạng tệp này không hỗ trợ xem trước trực tiếp.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Vui lòng tải tệp về máy tính để mở bằng ứng dụng phù hợp.
            </p>
            <a
              href={file.url}
              download={file.originalName}
              className="bg-drive-blue hover:bg-drive-blue-hover mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <MaterialDownloadIcon className="size-4" />
              <span>Tải về máy</span>
            </a>
          </div>
        )}
      </div>

      {/* Floating Mobile Image Controls Bar (matches Google Docs / TemplatePreviewLightbox) */}
      {isImage ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center px-3 sm:hidden print:hidden">
          {renderImageControls(true)}
        </div>
      ) : null}

      {/* Desktop zoomed pan hint */}
      {isImage && zoom > 1 ? (
        <div className="pointer-events-none fixed bottom-4 left-1/2 hidden -translate-x-1/2 rounded-full border border-white/10 bg-slate-950/85 px-3.5 py-1 text-[11px] font-medium text-slate-300 shadow-md backdrop-blur-xs sm:block print:hidden">
          Kéo chuột để di chuyển ảnh • Nhấn đúp hoặc phím 0 để đặt lại
        </div>
      ) : null}

      {/* Scoped print styling so Print prints only the image full-page */}
      {isImage ? (
        <style>{`
          @media print {
            body * {
              visibility: hidden !important;
            }
            #${printZoneId},
            #${printZoneId} * {
              visibility: visible !important;
            }
            #${modalId} {
              position: absolute !important;
              inset: 0 !important;
              background: #ffffff !important;
              display: block !important;
              backdrop-filter: none !important;
            }
            #${modalId} header {
              display: none !important;
            }
            #${printZoneId} {
              transform: none !important;
              display: flex !important;
              justify-content: center !important;
              align-items: center !important;
              width: 100% !important;
              height: auto !important;
              padding: 0 !important;
            }
            #${printZoneId} img {
              max-width: 100% !important;
              max-height: 100vh !important;
              box-shadow: none !important;
              border-radius: 0 !important;
            }
          }
        `}</style>
      ) : null}
    </div>
  );
}

/**
 * Full-viewport Google Drive-style Lightbox for student evidence files (images, PDFs,
 * attachments), rendered via React Portal to `document.body` so ancestor sheet clipping never traps it.
 */
export function FilePreviewModal({ file, onClose }: FilePreviewModalProps) {
  if (!file || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <FilePreviewLightboxContent key={file.url} file={file} onClose={onClose} />,
    document.body,
  );
}
