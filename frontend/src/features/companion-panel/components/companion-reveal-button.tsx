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
        className="border-line bg-surface focus-visible:ring-surface-tint/40 fixed right-2.5 bottom-3 z-30 flex size-8 cursor-pointer items-center justify-center rounded-full border text-slate-600 shadow-xs transition-all outline-none hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white"
      >
        <ChevronLeft className="size-4" />
      </button>
    </SimpleTooltip>
  );
}
