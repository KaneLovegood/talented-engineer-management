'use client';

import { Download, Eye, FileCheck2, FileText, LoaderCircle, Printer } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface WorkspaceTabsProps {
  criteriaCount: number;
  detail: any;
  isExportingPdf: boolean;
  onExportPdf: () => void;
  onPreviewSavedPdf: (fileId: string, originalName: string) => void;
  onTabChange: (tab: 'CRITERIA' | 'DOCUMENTS') => void;
  tab: 'CRITERIA' | 'DOCUMENTS';
}

// Thanh tab Tiêu chí / Đơn & Kế hoạch + toolbar tài liệu,
// tách từ applications-view.tsx (không đổi UI).
export function WorkspaceTabs({
  criteriaCount,
  detail,
  isExportingPdf,
  onExportPdf,
  onPreviewSavedPdf,
  onTabChange,
  tab,
}: WorkspaceTabsProps) {
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 pt-3 shadow-xs">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onTabChange('CRITERIA')}
          className={cn(
            'flex items-center gap-2 border-b-2 px-3 pb-3 text-sm font-bold transition-all',
            tab === 'CRITERIA'
              ? 'border-accent text-accent'
              : 'border-transparent text-slate-500 hover:text-slate-800',
          )}
        >
          <FileCheck2 className="size-4" />
          Tiêu chí & Minh chứng ({criteriaCount || 0})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('DOCUMENTS')}
          className={cn(
            'flex items-center gap-2 border-b-2 px-3 pb-3 text-sm font-bold transition-all',
            tab === 'DOCUMENTS'
              ? 'border-accent text-accent'
              : 'border-transparent text-slate-500 hover:text-slate-800',
          )}
        >
          <FileText className="size-4" />
          Đơn xét tuyển & Kế hoạch học tập
          {detail?.studyPlan && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              {detail.studyPlan.items?.length || 0} mục
            </span>
          )}
          {detail?.applicationPdfFileId && (
            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
              PDF đã lưu
            </span>
          )}
        </button>
      </div>

      {tab === 'DOCUMENTS' && (
        <div className="flex items-center gap-2 pb-2.5">
          {detail?.applicationPdfFileId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                void onPreviewSavedPdf(
                  detail.applicationPdfFileId,
                  `Don_va_Lo_trinh_${detail.studentCode || 'KSTN'}.pdf`,
                )
              }
              className="h-8 gap-1.5 border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Eye className="size-3.5" /> Xem PDF đã lưu
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isExportingPdf}
            onClick={onExportPdf}
            className="h-8 gap-1.5 border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {isExportingPdf ? (
              <LoaderCircle className="text-accent size-3.5 animate-spin" />
            ) : (
              <Download className="size-3.5" />
            )}
            Tải PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="h-8 gap-1.5 border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="size-3.5" /> In
          </Button>
        </div>
      )}
    </div>
  );
}
