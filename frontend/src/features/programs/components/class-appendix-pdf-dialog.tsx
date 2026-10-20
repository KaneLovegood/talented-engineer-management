'use client';

import React, { useId } from 'react';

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
  const rawId = useId();
  const containerId = `class-appendix-dialog-${rawId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const vm = useAppendixDialog(currentClass, program, students);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      id={containerId}
      data-appendix-print-root="class-appendix"
      className="fixed inset-0 z-50 flex flex-col bg-slate-900/80 backdrop-blur-xs transition-opacity duration-200"
    >
      <AppendixDialogHeader vm={vm} onClose={onClose} />

      <div className="flex flex-1 overflow-hidden">
        {vm.activeTab === 'preview' && <AppendixPreviewTab vm={vm} />}
        {vm.activeTab === 'edit-data' && <AppendixEditDataTab vm={vm} />}
        {vm.activeTab === 'settings' && <AppendixSettingsTab vm={vm} />}
      </div>

      {/* Global CSS for browser print matching 100% WYSIWYG A4 dimensions */}
      <style>{`
        @media print {
          @page {
            size: ${vm.isLandscape ? 'A4 landscape' : 'A4 portrait'};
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
            width: ${vm.isLandscape ? '297mm' : '210mm'} !important;
            min-width: ${vm.isLandscape ? '297mm' : '210mm'} !important;
            height: auto !important;
            min-height: 100% !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > * {
            visibility: hidden !important;
          }
          #${containerId},
          #${containerId} * {
            visibility: visible !important;
          }
          #${containerId} {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${vm.isLandscape ? '297mm' : '210mm'} !important;
            min-width: ${vm.isLandscape ? '297mm' : '210mm'} !important;
            height: auto !important;
            min-height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            display: block !important;
            z-index: 999999 !important;
          }
          #${containerId} header,
          #${containerId} nav,
          #${containerId} button {
            display: none !important;
          }
          #${containerId} > div {
            display: block !important;
            overflow: visible !important;
            background: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          #${containerId} .appendix-scroll-container {
            overflow: visible !important;
            max-height: none !important;
            height: auto !important;
            background: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
            display: block !important;
          }
          #${containerId} .appendix-print-root {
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
            width: ${vm.isLandscape ? '297mm' : '210mm'} !important;
            max-width: ${vm.isLandscape ? '297mm' : '210mm'} !important;
            min-width: ${vm.isLandscape ? '297mm' : '210mm'} !important;
            min-height: ${vm.isLandscape ? '210mm' : '297mm'} !important;
            height: ${vm.isLandscape ? '210mm' : '297mm'} !important;
            max-height: ${vm.isLandscape ? '210mm' : '297mm'} !important;
            padding: ${vm.isLandscape ? '12mm 16mm' : '16mm 14mm'} !important;
            background: #ffffff !important;
            overflow: hidden !important;
          }
          .appendix-page-sheet:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
        }
      `}</style>
    </div>
  );
}
