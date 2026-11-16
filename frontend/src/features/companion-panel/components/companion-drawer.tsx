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
      className="border-line/70 bg-surface animate-in fade-in slide-in-from-right-4 fixed top-16 right-14 bottom-[0.875rem] z-30 flex w-[22.5rem] flex-col overflow-hidden rounded-[24px] border shadow-2xs duration-150"
    >
      {/* Drawer Header */}
      <div className="border-line/50 flex h-12 shrink-0 items-center justify-between border-b px-5">
        <h2 className="text-fg-subtle text-[11px] font-semibold tracking-wider uppercase">
          {title}
        </h2>
        <SimpleTooltip side="bottom" content="Đóng (Esc)">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tiện ích"
            className="text-fg-subtle hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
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
