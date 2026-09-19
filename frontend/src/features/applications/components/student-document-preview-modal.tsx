'use client';

import { Download, LoaderCircle, Printer, X } from 'lucide-react';
import React, { useEffect } from 'react';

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

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-8">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-200 bg-slate-100 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-950">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {onExportPdf && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExportingPdf}
                onClick={onExportPdf}
                className="h-8 gap-1.5 border-slate-300 text-xs font-semibold dark:border-slate-700"
              >
                {isExportingPdf ? (
                  <LoaderCircle className="size-3.5 animate-spin text-[#002b6b] dark:text-blue-400" />
                ) : (
                  <Download className="size-3.5" />
                )}
                Tải PDF
              </Button>
            )}
            {onPrint && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onPrint}
                className="h-8 gap-1.5 border-slate-300 text-xs font-semibold dark:border-slate-700"
              >
                <Printer className="size-3.5" /> In
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              title="Đóng (Esc)"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Document Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8">
          <div className="mx-auto max-w-[720px] rounded-xl bg-white p-2 shadow-sm dark:bg-white">
            {children}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-6 py-3 dark:border-slate-800 dark:bg-slate-950">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
}
