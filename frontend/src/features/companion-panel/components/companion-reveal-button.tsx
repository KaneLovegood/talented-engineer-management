'use client';

import { ChevronLeft } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';

interface CompanionRevealButtonProps {
  onReveal: () => void;
  unreadCount?: number;
  pendingTasksCount?: number;
}

export function CompanionRevealButton({
  onReveal,
  unreadCount = 0,
  pendingTasksCount = 0,
}: CompanionRevealButtonProps) {
  const hasAttention = unreadCount > 0 || pendingTasksCount > 0;
  const details: string[] = [];
  if (unreadCount > 0) {
    details.push(`${unreadCount} tin nhắn chưa đọc`);
  }
  if (pendingTasksCount > 0) {
    details.push(`${pendingTasksCount} nhiệm vụ cần làm`);
  }
  const tooltipText =
    details.length > 0
      ? `Hiện bảng điều khiển bên (Alt+A) • ${details.join(' · ')}`
      : 'Hiện bảng điều khiển bên (Alt+A)';
  const ariaLabel =
    details.length > 0
      ? `Hiện bảng điều khiển bên (${details.join(', ')})`
      : 'Hiện bảng điều khiển bên';

  return (
    <SimpleTooltip side="left" content={tooltipText}>
      <button
        type="button"
        data-companion-reveal=""
        onClick={onReveal}
        aria-label={ariaLabel}
        className="border-line bg-surface focus-visible:ring-surface-tint/40 fixed right-2.5 bottom-3 z-30 flex size-8 cursor-pointer items-center justify-center rounded-full border text-slate-600 shadow-xs transition-all outline-none hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white"
      >
        <ChevronLeft className="size-4" />
        {hasAttention && (
          <span
            aria-hidden="true"
            className={`${unreadCount > 0 ? 'bg-danger' : 'bg-accent'} absolute -top-0.5 -right-0.5 size-2.5 rounded-full`}
          />
        )}
      </button>
    </SimpleTooltip>
  );
}
