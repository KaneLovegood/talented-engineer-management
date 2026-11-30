'use client';

import { Download, FileText, Printer, RotateCcw, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { isCompanionFullViewOverlayOpen } from '@/features/companion-panel/lib/companion-full-view';

export interface PreviewFile {
  fileId?: string;
  originalName: string;
  url: string;
  sizeBytes?: number;
}

interface FilePreviewModalProps {
  file: PreviewFile | null;
  onClose: () => void;
}

export function FilePreviewModal({ file, onClose }: FilePreviewModalProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const imagePosStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const isImage = file ? /\.(png|jpe?g|webp|svg|gif|bmp)$/i.test(file.originalName) : false;
  const isPdf = file ? /\.pdf$/i.test(file.originalName) : false;

  // Reset zoom & rotation when file changes
  useEffect(() => {
    if (file) {
      setZoom(1);
      setRotation(0);
      setPosition({ x: 0, y: 0 });
    }
  }, [file?.url]);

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

  // Keyboard navigation
  useEffect(() => {
    if (!file) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isCompanionFullViewOverlayOpen()) {
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (isImage) {
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          handleZoomIn();
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          handleZoomOut();
        } else if (e.key === '0' || e.key.toLowerCase() === 'r') {
          e.preventDefault();
          handleReset();
        }
      }
    };

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [file, isImage, onClose, handleZoomIn, handleZoomOut, handleReset]);

  // Pointer drag (mouse + touch) to pan when zoomed in
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!isImage || zoom <= 1) {
      return;
    }
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    imagePosStartRef.current = { ...position };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) {
      return;
    }
    const deltaX = e.clientX - dragStartRef.current.x;
    const deltaY = e.clientY - dragStartRef.current.y;
    setPosition({
      x: imagePosStartRef.current.x + deltaX,
      y: imagePosStartRef.current.y + deltaY,
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  if (!file) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-companion-full-view=""
      className="fixed inset-0 z-60 flex flex-col bg-slate-900/90 backdrop-blur-xs transition-opacity duration-200 select-none"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      {/* Header Toolbar */}
      <header
        className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-600/20 text-rose-400">
            <FileText className="size-5" />
          </div>
          <div className="min-w-0">
            <h2
              className="truncate text-sm font-bold text-white sm:text-base"
              title={file.originalName}
            >
              {file.originalName}
            </h2>
            <p className="truncate text-xs text-slate-400">
              {isImage
                ? 'Tệp hình ảnh minh chứng'
                : isPdf
                  ? 'Tài liệu PDF minh chứng'
                  : 'Tệp đính kèm'}
              {file.sizeBytes ? ` • ${(file.sizeBytes / 1024).toFixed(1)} KB` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Image specific zoom and rotation controls */}
          {isImage && (
            <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800 p-0.5 text-xs text-slate-300">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 0.25}
                className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                title="Thu nhỏ (-)"
                aria-label="Thu nhỏ"
              >
                <ZoomOut className="size-3.5" />
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="min-w-[44px] px-1 text-center font-mono text-xs font-semibold text-slate-200 transition-colors hover:text-white"
                title="Nhấp để đặt lại về 100% (Phím 0)"
                aria-label="Đặt lại phóng to 100%"
              >
                {Math.round(zoom * 100)}%
              </button>

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 4}
                className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                title="Phóng to (+)"
                aria-label="Phóng to"
              >
                <ZoomIn className="size-3.5" />
              </button>

              <div className="mx-0.5 h-4 w-px bg-slate-700" />

              <button
                type="button"
                onClick={handleRotateCw}
                className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                title="Xoay 90° (Phím R)"
                aria-label="Xoay 90 độ"
              >
                <RotateCw className="size-3.5" />
              </button>

              {(zoom !== 1 || rotation !== 0 || position.x !== 0 || position.y !== 0) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                  title="Đặt lại góc và kích thước"
                  aria-label="Đặt lại về mặc định"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Nút In */}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
            title="In tệp"
          >
            <Printer className="size-3.5" />
            <span className="hidden sm:inline">In trang</span>
          </button>

          {/* Download Link */}
          <a
            href={file.url}
            download={file.originalName}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-rose-600 px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-rose-500"
            title="Tải tệp về máy"
          >
            <Download className="size-3.5" />
            <span>Tải về</span>
          </a>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            title="Đóng (Esc)"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>
      </header>

      {/* Content Viewer Area */}
      <div
        className={`relative flex flex-1 items-center justify-center overflow-auto bg-slate-950 p-4 sm:p-6 ${
          isImage && zoom > 1 ? `touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}` : ''
        }`}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {isImage ? (
          <div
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
              className="max-h-[82vh] w-auto max-w-full rounded-lg object-contain shadow-2xl transition-all"
            />
          </div>
        ) : isPdf ? (
          <div className="mx-auto flex h-full max-h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-slate-800 bg-slate-900 shadow-2xl">
            <iframe
              src={file.url}
              title={file.originalName}
              className="h-full min-h-[80vh] w-full border-0 bg-white"
            />
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-700/50 bg-slate-900 p-8 text-center text-white shadow-xl">
            <FileText className="mx-auto mb-3 size-14 text-slate-400" />
            <p className="text-sm font-semibold text-slate-200">
              Định dạng tệp này không hỗ trợ xem trước trực tiếp.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Vui lòng tải tệp về máy tính để mở bằng ứng dụng phù hợp.
            </p>
            <a
              href={file.url}
              download={file.originalName}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-md transition-colors hover:bg-rose-500"
            >
              <Download className="size-4" /> Tải về máy
            </a>
          </div>
        )}

        {/* Quick Helper Floating Tip when Zoomed in */}
        {isImage && zoom > 1 && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/90 px-3 py-1 text-[11px] font-medium text-slate-300 shadow-md backdrop-blur-xs">
            Kéo chuột để di chuyển ảnh • Phím 0 để đặt lại
          </div>
        )}
      </div>
    </div>
  );
}
