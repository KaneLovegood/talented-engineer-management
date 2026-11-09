'use client';

import { Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';

interface SuggestionBulbProps {
  label: ReactNode;
  onApply: () => void;
  title: string;
  minWidth?: string;
}

export function SuggestionBulb({
  label,
  onApply,
  title,
  minWidth = 'min-w-[220px]',
}: SuggestionBulbProps) {
  return (
    <div className="group/bulb relative flex items-center">
      <button
        type="button"
        className="flex size-7 items-center justify-center rounded-full text-amber-600 transition-colors hover:bg-amber-100"
        title={title}
      >
        <Lightbulb className="size-3.5" />
      </button>
      <div
        className={`pointer-events-none absolute top-full right-0 z-30 mt-1 flex ${minWidth} max-w-[340px] items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 opacity-0 shadow-lg transition-all duration-150 group-focus-within/bulb:pointer-events-auto group-focus-within/bulb:opacity-100 group-hover/bulb:pointer-events-auto group-hover/bulb:opacity-100`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <Lightbulb className="size-3.5 shrink-0 text-amber-600" />
          <span className="truncate">{label}</span>
        </div>
        <button
          type="button"
          onClick={onApply}
          className="text-drive-blue shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium hover:bg-blue-100"
        >
          Áp dụng
        </button>
      </div>
    </div>
  );
}
