'use client';

import { ChevronLeft } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';

interface CompanionRevealButtonProps {
  onReveal: () => void;
}

export function CompanionRevealButton({ onReveal }: CompanionRevealButtonProps) {
  return (
    <SimpleTooltip side="left" content="Hiện bảng điều khiển bên (Alt+A)">
      <button
        type="button"
        onClick={onReveal}
        aria-label="Hiện bảng điều khiển bên"
        className="fixed bottom-3 right-2.5 z-30 flex size-8 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-slate-600 shadow-xs transition-all hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-surface-tint/40 outline-none dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white"
      >
        <ChevronLeft className="size-4" />
      </button>
    </SimpleTooltip>
  );
}
