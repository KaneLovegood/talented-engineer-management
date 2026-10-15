'use client';

import { Grid3X3, Layers, Sliders } from 'lucide-react';
import { useState } from 'react';

import type { ScoringMethod } from '@/features/scoring/types/scoring.types';

import { METHOD_GUIDES } from '../lib/scoring-group-lib';

interface MethodPillOptionProps {
  active: boolean;
  label: string;
  method: ScoringMethod;
  onClick: () => void;
}

export function MethodPillOption({ active, label, method, onClick }: MethodPillOptionProps) {
  const [hovered, setHovered] = useState(false);
  const guide = METHOD_GUIDES[method];

  return (
    <div className="relative inline-block">
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
          active
            ? 'bg-accent font-semibold text-white shadow-2xs'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        {label}
      </button>

      {hovered && (
        <div className="border-line-strong text-fg pointer-events-none absolute top-full left-1/2 z-50 mt-2 w-72 -translate-x-1/2 rounded-xl border bg-white p-3 text-xs shadow-xl duration-150 sm:w-80">
          {/* Arrow */}
          <div className="border-line-strong absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-t border-l bg-white" />

          <div className="relative z-10 space-y-1.5 text-left">
            <div className="text-accent flex items-center gap-1.5 font-bold">
              {method === 'TIERS' && <Layers className="text-accent size-3.5" />}
              {method === 'LINEAR' && <Sliders className="text-accent size-3.5" />}
              {method === 'MATRIX' && <Grid3X3 className="text-accent size-3.5" />}
              <span>{guide.title}</span>
            </div>

            <p className="text-fg-muted text-[11px] leading-relaxed">{guide.description}</p>

            <div className="bg-ok-soft bg-ok-soft text-ok rounded-md border p-2 text-[10px] leading-relaxed">
              💡 <strong>Gợi ý:</strong> {guide.suggestion}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
