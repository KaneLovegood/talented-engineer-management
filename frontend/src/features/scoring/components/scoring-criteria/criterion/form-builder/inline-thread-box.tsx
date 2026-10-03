'use client';

import { X } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface InlineThreadBoxProps {
  threads: string[];
  composerOpen: boolean;
  composerText: string;
  composerPlaceholder?: string;
  composerLabel: string;
  className?: string;
  onComposerTextChange: (value: string) => void;
  onComposerSave: () => void;
  onComposerCancel: () => void;
  onDeleteThread: (indexInField: number) => void;
}

/**
 * Cụm bình luận inline kiểu Google Docs: danh sách bình luận của 1 trường/tệp
 * + khung soạn mở ngay bên dưới. Dùng chung cho form readonly và hàng tệp.
 */
export function InlineThreadBox({
  threads,
  composerOpen,
  composerText,
  composerPlaceholder,
  composerLabel,
  className,
  onComposerTextChange,
  onComposerSave,
  onComposerCancel,
  onDeleteThread,
}: InlineThreadBoxProps) {
  if (threads.length === 0 && !composerOpen) {
    return null;
  }
  return (
    <div
      // Chặn click lan lên thẻ field/tệp (tránh mở lại khung soạn khi bấm Hủy/Lưu/Xóa).
      onClick={(e) => e.stopPropagation()}
      className={cn('mt-3 space-y-2 border-t border-amber-100 pt-3', className)}
    >
      {threads.map((text, i) => (
        <div key={`${composerLabel}-${i}`} className="rounded-lg bg-amber-50 p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-amber-800">Bình luận {i + 1}</span>
            <button
              type="button"
              onClick={() => onDeleteThread(i)}
              title="Xóa bình luận này"
              aria-label={`Xóa ${composerLabel} ${i + 1}`}
              className="grid size-6 cursor-pointer place-items-center rounded-md text-amber-400 hover:bg-amber-100 hover:text-rose-600"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <p className="mt-0.5 text-xs whitespace-pre-line text-slate-700">{text}</p>
        </div>
      ))}
      {composerOpen && (
        <div>
          <textarea
            autoFocus
            value={composerText}
            onChange={(e) => onComposerTextChange(e.target.value)}
            rows={2}
            placeholder={composerPlaceholder}
            aria-label={composerLabel}
            className="focus:border-accent w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900 focus:outline-none"
          />
          <div className="mt-1.5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onComposerCancel}
              className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={!composerText.trim()}
              onClick={onComposerSave}
              className="bg-accent hover:bg-accent-strong cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Lưu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
