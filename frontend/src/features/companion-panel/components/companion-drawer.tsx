'use client';

import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';

interface CompanionDrawerProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function CompanionDrawer({ title, onClose, children }: CompanionDrawerProps) {
  return (
    <aside
      aria-label={title}
      className="fixed top-16 right-14 bottom-[0.875rem] z-30 flex w-[22.5rem] flex-col overflow-hidden rounded-[24px] border border-line/70 bg-surface shadow-2xs animate-in fade-in slide-in-from-right-4 duration-150"
    >
      {/* Drawer Header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-line/50 px-5">
        <h2 className="text-[11px] font-semibold tracking-wider text-fg-subtle uppercase">
          {title}
        </h2>
        <SimpleTooltip side="bottom" content="Đóng (Esc)">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tiện ích"
            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-fg-subtle transition-colors hover:bg-surface-3 hover:text-fg focus-visible:ring-2 focus-visible:ring-surface-tint/40 outline-none"
          >
            <X className="size-4" />
          </button>
        </SimpleTooltip>
      </div>

      {/* Drawer Content */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </aside>
  );
}
