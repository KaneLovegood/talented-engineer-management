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
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';

interface StudentDocumentPreviewModalProps {
  children: React.ReactNode;
  isExportingPdf?: boolean;
  isOpen: boolean;
  onClose: () => void;
  onExportPdf?: () => void;
  onPrint?: () => void;
  subtitle?: string;
  title: string;
}

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2.0;
const ZOOM_STEP = 0.15;

export function StudentDocumentPreviewModal({
  children,
  isExportingPdf = false,
  isOpen,
  onClose,
  onExportPdf,
  onPrint,
  subtitle = 'Văn bản định dạng hành chính chính thức theo mẫu biểu của Nhà trường',
  title,
}: StudentDocumentPreviewModalProps) {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (isOpen) {
      setZoom(1);
    }
  }, [isOpen]);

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
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      id="student-document-preview-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/80 backdrop-blur-xs transition-opacity duration-200"
    >
      {/* Top Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-600/20 text-rose-400">
            <FileText className="size-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-white sm:text-base" title={title}>
              {title}
            </h2>
            <p className="truncate text-xs text-slate-400" title={subtitle}>
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom Controls */}
          <div className="flex items-center rounded-lg border border-slate-700 bg-slate-800 p-0.5 text-xs text-slate-300">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={zoom <= ZOOM_MIN}
              className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title="Thu nhỏ (-)"
              aria-label="Thu nhỏ"
            >
              <ZoomOut className="size-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetZoom}
              className="min-w-[44px] px-1 text-center font-mono text-xs font-semibold text-slate-200 transition-colors hover:text-white"
              title="Nhấp để đặt lại về 100%"
              aria-label="Đặt lại phóng to 100%"
            >
              {Math.round(zoom * 100)}%
            </button>

            <button
              type="button"
              onClick={handleZoomIn}
              disabled={zoom >= ZOOM_MAX}
              className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title="Phóng to (+)"
              aria-label="Phóng to"
            >
              <ZoomIn className="size-3.5" />
            </button>

            <div className="mx-0.5 h-4 w-px bg-slate-700" />

            <button
              type="button"
              onClick={handleResetZoom}
              disabled={zoom === 1}
              className="grid size-7 cursor-pointer place-items-center rounded text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title="Đặt lại về mặc định (100%)"
              aria-label="Đặt lại về mặc định"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>

          {/* In Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="h-9 border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white"
          >
            <Printer className="mr-1.5 size-3.5" /> In trang
          </Button>

          {/* Tải PDF Button */}
          {onExportPdf && (
            <Button
              type="button"
              size="sm"
              disabled={isExportingPdf}
              onClick={onExportPdf}
              className="h-9 bg-rose-600 px-4 text-xs font-semibold text-white shadow-xs hover:bg-rose-500"
            >
              {isExportingPdf ? (
                <>
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> Đang tạo PDF...
                </>
              ) : (
                <>
                  <Download className="mr-1.5 size-3.5" /> Tải file PDF
                </>
              )}
            </Button>
          )}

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

      {/* Document Body */}
      <div className="kstn-student-doc-viewport flex-1 overflow-y-auto bg-slate-200/80 p-4 sm:p-8 dark:bg-slate-950">
        <div
          className="kstn-student-doc-zoom-container mx-auto flex justify-center"
          style={{
            width: zoom > 1 ? `${Math.round(850 * zoom)}px` : '100%',
          }}
        >
          <div
            className="kstn-student-doc-zoom-stage"
            style={{
              maxWidth: '100%',
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease-out',
              width: '850px',
            }}
          >
            <div className="mx-auto min-h-[1100px] max-w-[850px] rounded-xs bg-white p-8 text-black shadow-xl sm:p-12">
              {children}
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          *,
          *::before,
          *::after {
            scrollbar-width: none !important;
            -ms-overflow-style: none !important;
          }
          ::-webkit-scrollbar {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
          }
          html,
          body {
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
          #student-document-preview-modal,
          #student-document-preview-modal * {
            visibility: visible !important;
          }
          #student-document-preview-modal {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
            overflow: visible !important;
            display: block !important;
          }
          #student-document-preview-modal header,
          #student-document-preview-modal button {
            display: none !important;
          }
          .kstn-student-doc-viewport,
          .kstn-student-doc-zoom-container,
          .kstn-student-doc-zoom-stage {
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
          #student-document-preview-modal article,
          #student-document-preview-modal .kstn-a4-paper {
            width: 210mm !important;
            max-width: 210mm !important;
            min-height: auto !important;
            margin: 0 auto !important;
            padding: 12mm 16mm !important;
            box-sizing: border-box !important;
            border: none !important;
            box-shadow: none !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
        }
      `}</style>
    </div>
  );
}
