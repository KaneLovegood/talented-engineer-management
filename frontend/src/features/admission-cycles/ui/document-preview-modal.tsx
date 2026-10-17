'use client';

import { Download, LoaderCircle, Printer, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import React, { useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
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

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2.0;
const ZOOM_STEP = 0.15;

export function DocumentPreviewModal({
  children,
  exportFileName = 'Tai_lieu.pdf',
  icon,
  isOpen,
  onClose,
  subtitle,
  title,
}: DocumentPreviewModalProps) {
  const [zoom, setZoom] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [contentHeight, setContentHeight] = useState<number | null>(null);

  const contentRef = useRef<HTMLDivElement>(null);
  const printId = useId().replace(/[:]/g, '_');
  const printZoneId = `kstn-doc-print-zone-${printId}`;

  // Reset zoom on open
  useEffect(() => {
    if (isOpen) {
      setZoom(1);
    }
  }, [isOpen]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  // Track height of content to adapt scroll area when zoomed
  useEffect(() => {
    if (!isOpen || !contentRef.current) {
      return;
    }
    const updateHeight = () => {
      if (contentRef.current) {
        setContentHeight(contentRef.current.offsetHeight);
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [isOpen]);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(ZOOM_MAX, +(prev + ZOOM_STEP).toFixed(2)));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(ZOOM_MIN, +(prev - ZOOM_STEP).toFixed(2)));
  };

  const handleResetZoom = () => {
    setZoom(1);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = async () => {
    if (!contentRef.current) {
      return;
    }
    setIsExporting(true);
    try {
      const res = await exportApplicationAndStudyPlanPdf([contentRef.current], exportFileName);
      res.download();
      notification.success('Đã tải xuống file PDF thành công!');
    } catch (err: any) {
      notification.error(err?.message || 'Không thể xuất file PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      {/* Modal Container */}
      <div className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Header Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon}
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900" title={title}>
                {title}
              </h3>
              {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Zoom Controls */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-white px-1 py-0.5 shadow-2xs">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= ZOOM_MIN}
                className="grid size-7 cursor-pointer place-items-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
                title="Thu nhỏ (-)"
                aria-label="Thu nhỏ"
              >
                <ZoomOut className="size-3.5" />
              </button>

              <button
                type="button"
                onClick={handleResetZoom}
                className="hover:text-accent min-w-[44px] px-1 text-center font-mono text-xs font-semibold text-slate-700 transition-colors"
                title="Nhấp để đặt lại về 100%"
                aria-label="Đặt lại phóng to 100%"
              >
                {Math.round(zoom * 100)}%
              </button>

              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= ZOOM_MAX}
                className="grid size-7 cursor-pointer place-items-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
                title="Phóng to (+)"
                aria-label="Phóng to"
              >
                <ZoomIn className="size-3.5" />
              </button>

              <div className="mx-0.5 h-4 w-px bg-slate-200" />

              <button
                type="button"
                onClick={handleResetZoom}
                disabled={zoom === 1}
                className="grid size-7 cursor-pointer place-items-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30"
                title="Đặt lại về mặc định (100%)"
                aria-label="Đặt lại về mặc định"
              >
                <RotateCcw className="size-3.5" />
              </button>
            </div>

            {/* Nút Tải về / Xuất PDF */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExporting}
              onClick={handleDownload}
              className="h-8 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {isExporting ? (
                <LoaderCircle className="text-accent size-3.5 animate-spin" />
              ) : (
                <Download className="size-3.5" />
              )}
              <span>Tải về</span>
            </Button>

            {/* Nút In */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="h-8 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Printer className="size-3.5" />
              <span>In</span>
            </Button>

            {/* Nút đóng X */}
            <button
              type="button"
              onClick={onClose}
              className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700"
              title="Đóng (Esc)"
              aria-label="Đóng"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Modal Document Body */}
        <div className="flex-1 scrollbar-thin overflow-auto bg-slate-100 p-4 sm:p-6">
          <div
            className="mx-auto flex justify-center"
            style={{
              height: contentHeight ? `${Math.round(contentHeight * zoom)}px` : undefined,
              width: zoom > 1 ? `${Math.round(850 * zoom)}px` : '100%',
            }}
          >
            <div
              style={{
                maxWidth: '100%',
                transform: `scale(${zoom})`,
                transformOrigin: 'top center',
                transition: 'transform 0.15s ease-out',
                width: '850px',
              }}
            >
              <div
                ref={contentRef}
                id={printZoneId}
                className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8"
              >
                {children}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-white px-5 py-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-7.5 text-xs font-semibold"
          >
            Đóng
          </Button>
        </div>
      </div>

      {/* Global Print Stylesheet for this document preview */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #${printZoneId},
          #${printZoneId} * {
            visibility: visible !important;
          }
          #${printZoneId} {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
            transform: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
        }
      `}</style>
    </div>
  );
}
