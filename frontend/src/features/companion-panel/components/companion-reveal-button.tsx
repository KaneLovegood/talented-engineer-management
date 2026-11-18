'use client';

import { ChevronLeft } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';

interface CompanionRevealButtonProps {
  onReveal: () => void;
  unreadCount?: number;
}

export function CompanionRevealButton({ onReveal, unreadCount = 0 }: CompanionRevealButtonProps) {
  const tooltipText =
    unreadCount > 0
      ? 'Hiện bảng điều khiển bên (Alt+A) • Có tin nhắn chưa đọc'
      : 'Hiện bảng điều khiển bên (Alt+A)';
  const ariaLabel =
    unreadCount > 0
      ? 'Hiện bảng điều khiển bên (có tin nhắn chưa đọc)'
      : 'Hiện bảng điều khiển bên';

  return (
    <SimpleTooltip side="left" content={tooltipText}>
      <button
        type="button"
        onClick={onReveal}
        aria-label={ariaLabel}
        className="border-line bg-surface focus-visible:ring-surface-tint/40 fixed right-2.5 bottom-3 z-30 flex size-8 cursor-pointer items-center justify-center rounded-full border text-slate-600 shadow-xs transition-all outline-none hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white"
      >
        <ChevronLeft className="size-4" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="bg-danger absolute -top-0.5 -right-0.5 size-2.5 rounded-full"
          />
        )}
      </button>
    </SimpleTooltip>
  );
}
