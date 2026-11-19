'use client';

import { Layers, Link2, PenTool, RotateCcw, Save, SlidersHorizontal, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';

export type CanvasSidebarTab = 'BLOCKS' | 'VARIABLES' | 'STYLE';

interface CanvasSidebarHeadProps {
  activeSidebarTab: CanvasSidebarTab;
  criteriaMode: boolean;
  isDraft: boolean;
  isSaving: boolean;
  onReset: () => void;
  onSave: () => void;
  onTabChange: (tab: CanvasSidebarTab) => void;
  readOnlyHint: string;
}

// Đầu thanh công cụ: nút lưu/khôi phục + tab điều hướng,
// tách từ application-form-canvas.tsx (không đổi UI).
export function CanvasSidebarHead({
  activeSidebarTab,
  criteriaMode,
  isDraft,
  isSaving,
  onReset,
  onSave,
  onTabChange,
  readOnlyHint,
}: CanvasSidebarHeadProps) {
  return (
    <>
      {/* Header Action Tools */}
      <div className="border-b border-slate-100 pb-3">
        {!isDraft && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
            <span className="font-semibold">Chế độ chỉ xem:</span> {readOnlyHint}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <PenTool className="size-4" />
            </span>
            <div className="truncate">
              <h3 className="text-xs font-bold tracking-wide text-slate-900 uppercase">
                Bộ công cụ
              </h3>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onReset}
              disabled={isSaving || !isDraft}
              className="h-7 cursor-pointer px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              title={!isDraft ? readOnlyHint : 'Khôi phục mẫu chuẩn Phụ lục 1'}
            >
              <RotateCcw className="mr-1 size-3" /> Khôi phục
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={onSave}
              disabled={isSaving || !isDraft}
              className="h-7 cursor-pointer bg-blue-600 px-3 text-[11px] font-bold text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              title={!isDraft ? readOnlyHint : undefined}
            >
              <Save className="mr-1 size-3" />
              {isSaving ? 'Đang lưu...' : 'Lưu'}
            </Button>
          </div>
        </div>
      </div>

      {/* Segmented Tabs Navigation: THÊM KHỐI | BIẾN TỰ ĐỘNG | ĐỊNH DẠNG */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => onTabChange('BLOCKS')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
            activeSidebarTab === 'BLOCKS'
              ? 'text-accent bg-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          <Layers className="size-3.5" />
          <span>Thêm khối</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('VARIABLES')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
            activeSidebarTab === 'VARIABLES'
              ? 'text-accent bg-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          {criteriaMode ? (
            <Link2 className="size-3.5 text-emerald-600" />
          ) : (
            <Sparkles className="size-3.5 text-amber-500" />
          )}
          <span>{criteriaMode ? 'Gán tiêu chí' : 'Biến tự động'}</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('STYLE')}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
            activeSidebarTab === 'STYLE'
              ? 'text-accent bg-white font-bold shadow-xs'
              : 'text-slate-600 hover:text-slate-950'
          }`}
        >
          <SlidersHorizontal className="size-3.5" />
          <span>Định dạng</span>
        </button>
      </div>
    </>
  );
}
