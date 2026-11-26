'use client';

import { ArrowRight, Grid3X3, Layers, Lightbulb, Sliders } from 'lucide-react';
import { useRef, useState } from 'react';

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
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
  const triggerRef = useRef<HTMLButtonElement>(null);
  const guide = METHOD_GUIDES[method];

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        role="radio"
        aria-checked={active}
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition ${
          active
            ? 'bg-accent text-accent-on font-semibold shadow-2xs'
            : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
        }`}
      >
        {label}
      </button>

      <AnchoredFloatingPortal
        open={hovered}
        anchorRef={triggerRef}
        align="start"
        sideOffset={8}
        maxHeight={340}
        role="tooltip"
        className="border-line/90 bg-surface text-fg pointer-events-none w-[min(calc(100vw-24px),22rem)] rounded-xl border p-3.5 text-xs shadow-[0_8px_28px_rgba(15,23,42,0.16)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.5)]"
      >
        <div className="space-y-2.5 text-left">
          <div className="text-accent flex items-center gap-1.5 font-semibold">
            {method === 'TIERS' && <Layers className="size-3.5 shrink-0" aria-hidden="true" />}
            {method === 'LINEAR' && <Sliders className="size-3.5 shrink-0" aria-hidden="true" />}
            {method === 'MATRIX' && <Grid3X3 className="size-3.5 shrink-0" aria-hidden="true" />}
            <span>{guide.title}</span>
          </div>

          <p className="text-fg-muted text-xs leading-relaxed">{guide.description}</p>

          <div className="border-line/60 bg-surface-2/70 space-y-1.5 rounded-lg border px-2.5 py-2">
            <div className="text-fg-subtle text-xs font-semibold">Ví dụ minh họa</div>
            <div className="space-y-1">
              {guide.examples.map((example) => (
                <div
                  key={example.condition}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-fg min-w-0 truncate">{example.condition}</span>
                  <span className="text-accent inline-flex shrink-0 items-center gap-1 font-semibold tabular-nums">
                    <ArrowRight className="text-fg-subtle size-3" aria-hidden="true" />
                    <span>{example.result}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-ok-soft text-ok border-ok/20 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs leading-relaxed">
            <Lightbulb className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Khi nào nên dùng:</strong> {guide.suggestion}
            </span>
          </div>
        </div>
      </AnchoredFloatingPortal>
    </div>
  );
}
