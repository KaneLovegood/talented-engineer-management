'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';

interface CompanionDrawerProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

function subscribeToViewport(listener: () => void) {
  const media = window.matchMedia('(max-width: 1023px)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

function mobileViewport() {
  return window.matchMedia('(max-width: 1023px)').matches;
}

export function CompanionDrawer({ title, onClose, children }: CompanionDrawerProps) {
  const panel = useRef<HTMLElement>(null);
  const isMobile = useSyncExternalStore(subscribeToViewport, mobileViewport, () => false);
  useEffect(() => {
    if (!isMobile) {
      return;
    }
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') {
        return;
      }
      const items = panel.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
      );
      if (!items?.length) {
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', trap);
      previousFocus?.focus();
    };
  }, [isMobile]);
  return (
    <>
      <div className="bg-fg/20 fixed inset-0 z-50 lg:hidden" onClick={onClose} aria-hidden="true" />
      <aside
        ref={panel}
        tabIndex={-1}
        role={isMobile ? 'dialog' : undefined}
        aria-modal={isMobile ? true : undefined}
        aria-label={title}
        data-appearance-companion
        className="border-line/70 bg-surface fixed inset-x-3 top-3 bottom-3 z-50 flex flex-col overflow-hidden rounded-[24px] border shadow-2xs outline-none lg:top-16 lg:right-14 lg:bottom-[0.875rem] lg:left-auto lg:z-30 lg:w-[22.5rem]"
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
              className="text-fg-subtle hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:size-8"
            >
              <X className="size-4" />
            </button>
          </SimpleTooltip>
        </div>

        {/* Drawer Content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
      </aside>
    </>
  );
}
