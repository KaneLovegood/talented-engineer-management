'use client';

import { Download, Eye, FileDown, LoaderCircle, Printer, Settings2, Table, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { AppendixDialogModel } from '../hooks/use-appendix-dialog';

interface AppendixDialogHeaderProps {
  vm: AppendixDialogModel;
  onClose: () => void;
}

export function AppendixDialogHeader({ vm, onClose }: AppendixDialogHeaderProps) {
  const {
    activeTab,
    currentClass,
    handleExportPdf,
    handlePrint,
    isExporting,
    isLandscape,
    orientation,
    setActiveTab,
    setOrientation,
    studentRows,
  } = vm;

  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white sm:px-6">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-rose-600/20 text-rose-400">
          <FileDown className="size-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold sm:text-base">Xuất quyết định công nhận sinh viên</h2>
          <p className="text-xs text-slate-400">
            Lớp:{' '}
            <span className="font-semibold text-white">
              {currentClass.name || currentClass.code}
            </span>{' '}
            • Sĩ số: {studentRows.length} sinh viên • Khổ in: {isLandscape ? 'A4 Ngang' : 'A4 Dọc'}
          </p>
        </div>
      </div>

      {/* View mode toggle & Action buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Tab selector */}
        <div className="flex rounded-lg bg-slate-800 p-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
              activeTab === 'preview'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="size-3.5" /> Bản in xem trước
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('edit-data')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
              activeTab === 'edit-data'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Table className="size-3.5" /> Điền dữ liệu cột ({studentRows.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors ${
              activeTab === 'settings'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Settings2 className="size-3.5" /> Tùy chỉnh quyết định
          </button>
        </div>

        {/* Orientation switch */}
        <div className="hidden rounded-lg bg-slate-800 p-1 text-xs sm:flex">
          <button
            type="button"
            onClick={() => setOrientation('portrait')}
            className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
              !isLandscape ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Khổ Dọc
          </button>
          <button
            type="button"
            onClick={() => setOrientation('landscape')}
            className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
              isLandscape ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Khổ Ngang
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={handlePrint}
          className="h-9 border-slate-700 bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white"
        >
          <Printer className="mr-1.5 size-3.5" /> In trang
        </Button>

        <Button
          type="button"
          onClick={() => void handleExportPdf()}
          disabled={isExporting}
          className="h-9 bg-rose-600 px-4 text-xs font-semibold text-white shadow-xs hover:bg-rose-500"
        >
          {isExporting ? (
            <>
              <LoaderCircle className="mr-1.5 size-3.5 animate-spin" /> Đang tạo PDF...
            </>
          ) : (
            <>
              <Download className="mr-1.5 size-3.5" /> Tải file PDF
            </>
          )}
        </Button>

        <button
          type="button"
          onClick={onClose}
          className="ml-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          title="Đóng"
        >
          <X className="size-5" />
        </button>
      </div>
    </header>
  );
}

// Re-export orientation type guard used by settings form.
export function isAppendixOrientation(value: string): value is typeof orientation {
  return value === 'portrait' || value === 'landscape';
}

declare const orientation: 'portrait' | 'landscape';
