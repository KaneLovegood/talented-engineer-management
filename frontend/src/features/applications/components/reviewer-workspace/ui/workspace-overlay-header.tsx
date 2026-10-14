'use client';

import { CheckCircle2, Edit, Lock, X } from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';

interface WorkspaceOverlayHeaderProps {
  canApprove: boolean;
  detail: any;
  isAdjusting: boolean;
  isEvaluated: boolean;
  isReadOnly: boolean;
  isSaving: boolean;
  onAdjust: () => void;
  onCancelAdjust: () => void;
  onClose: () => void;
  onSave: () => void;
  totalScore: number;
}

// Header overlay workspace duyệt hồ sơ, tách từ applications-view.tsx.
export function WorkspaceOverlayHeader({
  canApprove,
  detail,
  isAdjusting,
  isEvaluated,
  isReadOnly,
  isSaving,
  onAdjust,
  onCancelAdjust,
  onClose,
  onSave,
  totalScore,
}: WorkspaceOverlayHeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-xs">
      <div className="flex min-w-0 items-center gap-4">
        <BackButton onClick={onClose} title="Quay lại danh sách" />
        <div className="h-6 w-px bg-slate-200" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                isAdjusting
                  ? 'bg-amber-100 text-amber-800'
                  : isEvaluated
                    ? 'bg-slate-100 text-slate-700'
                    : 'bg-accent-soft text-accent'
              }`}
            >
              {isAdjusting
                ? 'ĐANG ĐIỀU CHỈNH ĐÁNH GIÁ'
                : isEvaluated
                  ? 'HỒ SƠ ĐÃ DUYỆT (CHỈ XEM)'
                  : 'DUYỆT HỒ SƠ'}
            </span>
            <span className="truncate text-xs font-bold text-slate-800">
              {detail?.studentName} · MSSV: {detail?.studentCode}
            </span>
          </div>
        </div>
      </div>

      {/* Header Right Action Area */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5">
          <span className="text-xs font-medium text-slate-600">Điểm tổng kết:</span>
          <span className="text-accent font-mono text-sm font-bold">{totalScore.toFixed(2)}</span>
        </div>

        {!isReadOnly ? (
          <div className="flex items-center gap-2">
            {isAdjusting && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancelAdjust}
                className="h-10 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy điều chỉnh
              </Button>
            )}
            <Button
              onClick={onSave}
              disabled={isSaving}
              className="bg-accent hover:bg-accent-strong h-10 px-5 text-xs font-semibold text-white shadow-sm"
            >
              <CheckCircle2 className="mr-1.5 size-4" />
              {isSaving ? 'Đang lưu...' : 'Lưu đánh giá & Điểm'}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600">
              <Lock className="size-3.5" /> Đã hoàn tất phê duyệt
            </div>
            {canApprove && (
              <Button
                type="button"
                variant="outline"
                onClick={onAdjust}
                className="border-accent/30 text-accent hover:bg-accent-soft h-10 bg-white px-3 text-xs font-bold"
              >
                <Edit className="mr-1.5 size-3.5" /> Điều chỉnh đánh giá
              </Button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="ml-2 grid size-9 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          title="Đóng giao diện"
        >
          <X className="size-5" />
        </button>
      </div>
    </header>
  );
}
