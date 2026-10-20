'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import type {
  ClassStudent,
  ProgramClass,
  ProgramSummary,
} from '@/features/programs/types/programs.types';

import { useAppendixDialog } from './appendix-pdf/hooks/use-appendix-dialog';
import { AppendixDialogHeader } from './appendix-pdf/ui/appendix-dialog-header';
import { AppendixEditDataTab } from './appendix-pdf/ui/appendix-edit-data-tab';
import { AppendixPreviewTab } from './appendix-pdf/ui/appendix-preview-tab';
import { AppendixSettingsTab } from './appendix-pdf/ui/appendix-settings-tab';

export interface ClassAppendixPdfDialogProps {
  currentClass: ProgramClass;
  isOpen: boolean;
  onClose: () => void;
  program: ProgramSummary;
  students: ClassStudent[];
}

export function ClassAppendixPdfDialog({
  currentClass,
  isOpen,
  onClose,
  program,
  students,
}: ClassAppendixPdfDialogProps) {
  const [mounted, setMounted] = useState(false);
  const vm = useAppendixDialog(currentClass, program, students);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Dynamically inject print CSS into document.head to guarantee accurate WYSIWYG
  // dimensions, orientation, and isolation across browser print engines.
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return;
    }

    let styleEl = document.getElementById(
      'appendix-dynamic-print-style',
    ) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'appendix-dynamic-print-style';
      document.head.appendChild(styleEl);
    }

    const orientationStyle = vm.isLandscape ? 'A4 landscape' : 'A4 portrait';
    const pageWidth = vm.isLandscape ? '297mm' : '210mm';
    const pageHeight = vm.isLandscape ? '210mm' : '297mm';
    const pagePadding = vm.isLandscape ? '12mm 16mm' : '16mm 14mm';

    styleEl.textContent = `
      @media print {
        @page {
          size: ${orientationStyle};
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
          width: ${pageWidth} !important;
          min-width: ${pageWidth} !important;
          height: auto !important;
          min-height: 100% !important;
          overflow: visible !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        /* Completely hide all main application siblings so no layouts leak into print */
        body > *:not(#class-appendix-portal-root) {
          display: none !important;
        }
        #class-appendix-portal-root {
          display: block !important;
          position: static !important;
          width: ${pageWidth} !important;
          min-width: ${pageWidth} !important;
          height: auto !important;
          min-height: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          overflow: visible !important;
          z-index: 999999 !important;
        }
        #class-appendix-portal-root header,
        #class-appendix-portal-root nav,
        #class-appendix-portal-root button {
          display: none !important;
        }
        #class-appendix-portal-root > div {
          display: block !important;
          overflow: visible !important;
          background: #ffffff !important;
          padding: 0 !important;
          margin: 0 !important;
        }
        #class-appendix-portal-root .appendix-scroll-container {
          overflow: visible !important;
          max-height: none !important;
          height: auto !important;
          background: #ffffff !important;
          padding: 0 !important;
          margin: 0 !important;
          display: block !important;
        }
        #class-appendix-portal-root .appendix-print-root {
          margin: 0 !important;
          padding: 0 !important;
          display: block !important;
          gap: 0 !important;
        }
        .appendix-page-sheet {
          box-shadow: none !important;
          margin: 0 auto !important;
          border: none !important;
          page-break-after: always !important;
          break-after: page !important;
          page-break-inside: avoid !important;
          break-inside: avoid !important;
          box-sizing: border-box !important;
          width: ${pageWidth} !important;
          max-width: ${pageWidth} !important;
          min-width: ${pageWidth} !important;
          min-height: ${pageHeight} !important;
          height: ${pageHeight} !important;
          max-height: ${pageHeight} !important;
          padding: ${pagePadding} !important;
          background: #ffffff !important;
          overflow: hidden !important;
        }
        .appendix-page-sheet:last-child {
          page-break-after: auto !important;
          break-after: auto !important;
        }
      }
    `;

    return () => {
      const el = document.getElementById('appendix-dynamic-print-style');
      el?.remove();
    };
  }, [isOpen, vm.isLandscape]);

  if (!isOpen || !mounted) {
    return null;
  }

  return createPortal(
    <div
      id="class-appendix-portal-root"
      data-appendix-print-root="class-appendix"
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/80 backdrop-blur-xs transition-opacity duration-200"
    >
      <AppendixDialogHeader vm={vm} onClose={onClose} />

      <div className="flex flex-1 overflow-hidden">
        {vm.activeTab === 'preview' && <AppendixPreviewTab vm={vm} />}
        {vm.activeTab === 'edit-data' && <AppendixEditDataTab vm={vm} />}
        {vm.activeTab === 'settings' && <AppendixSettingsTab vm={vm} />}
      </div>
    </div>,
    document.body,
  );
}
