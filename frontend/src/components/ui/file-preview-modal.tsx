'use client';

import { Download, FileText, RotateCcw, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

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

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file, isImage, onClose, handleZoomIn, handleZoomOut, handleReset]);

  // Mouse drag to pan when zoomed in
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isImage || zoom <= 1) {
      return;
    }
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    imagePosStartRef.current = { ...position };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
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

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  if (!file) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs select-none sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative flex h-full max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/30 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="size-4 shrink-0 text-[#002b6b]" />
            <span
              className="max-w-[200px] truncate text-xs font-bold text-slate-800 sm:max-w-xs md:max-w-md"
              title={file.originalName}
            >
              {file.originalName}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Image specific zoom and rotation controls */}
            {isImage && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-1 py-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.25}
                  className="grid size-7 cursor-pointer place-items-center rounded text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30"
                  title="Thu nhỏ (-)"
                >
                  <ZoomOut className="size-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="min-w-[42px] px-1 text-center font-mono text-[11px] font-bold text-slate-700 hover:text-[#002b6b]"
                  title="Nhấp để đặt lại về 100% (Phím 0)"
                >
                  {Math.round(zoom * 100)}%
                </button>

                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 4}
                  className="grid size-7 cursor-pointer place-items-center rounded text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30"
                  title="Phóng to (+)"
                >
                  <ZoomIn className="size-3.5" />
                </button>

                <div className="mx-0.5 h-4 w-px bg-slate-200" />

                <button
                  type="button"
                  onClick={handleRotateCw}
                  className="grid size-7 cursor-pointer place-items-center rounded text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  title="Xoay 90° (Phím R)"
                >
                  <RotateCw className="size-3.5" />
                </button>

                {(zoom !== 1 || rotation !== 0 || position.x !== 0 || position.y !== 0) && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="grid size-7 cursor-pointer place-items-center rounded text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    title="Đặt lại góc và kích thước"
                  >
                    <RotateCcw className="size-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Download Link */}
            <a
              href={file.url}
              download={file.originalName}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900"
              title="Tải tệp về máy"
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">Tải về</span>
            </a>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
              title="Đóng (Esc)"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Content Viewer Area */}
        <div
          className={`relative flex flex-1 items-center justify-center overflow-auto bg-slate-950/90 p-4 ${
            isImage && zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
          }`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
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
                className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain shadow-2xl transition-all"
              />
            </div>
          ) : isPdf ? (
            <iframe
              src={file.url}
              title={file.originalName}
              className="h-full min-h-[75vh] w-full rounded-lg border-0 bg-white shadow-xl"
            />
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
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white shadow-md transition-colors hover:bg-[#1a428a]"
              >
                <Download className="size-4" /> Tải về máy
              </a>
            </div>
          )}

          {/* Quick Helper Floating Tip when Zoomed in */}
          {isImage && zoom > 1 && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/80 px-3 py-1 text-[10px] font-medium text-slate-300 shadow-md backdrop-blur-xs">
              Kéo chuột để di chuyển ảnh • Phím 0 để đặt lại
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
