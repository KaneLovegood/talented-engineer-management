'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';

import { COMPANION_TOOLS } from '@/features/companion-panel/components/companion-rail';
import type { CompanionTool } from '@/features/companion-panel/types/companion.types';

interface CompanionMobileRailProps {
  activeTool: CompanionTool | null;
  onSelect: (tool: CompanionTool) => void;
  unreadMessagesCount?: number;
}

/**
 * Mobile (< lg) right-edge pull tab that slides out the vertical 4-tool Companion Rail
 * (Calendar, Notes, Tasks, Messages), mirroring the desktop side panel without occupying permanent width.
 */
export function CompanionMobileRail({
  activeTool,
  onSelect,
  unreadMessagesCount = 0,
}: CompanionMobileRailProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (activeTool) {
      setIsOpen(false);
    }
  }, [activeTool]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // While a tool drawer is open on mobile, switching happens inside CompanionDrawer's header.
  if (activeTool) {
    return null;
  }

  const triggerAriaLabel =
    unreadMessagesCount > 0
      ? `Mở thanh tiện ích (${unreadMessagesCount} tin nhắn chưa đọc)`
      : 'Mở thanh tiện ích';

  return (
    <div className="lg:hidden print:hidden" data-appearance-companion>
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={triggerAriaLabel}
          aria-expanded={false}
          title="Mở tiện ích (Lịch, Ghi chú, Nhiệm vụ, Tin nhắn)"
          className="border-line/85 bg-drive-surface/95 text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 fixed top-1/2 right-0 z-30 flex h-12 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-l-full border border-r-0 pr-0.5 pl-1 shadow-md backdrop-blur-sm transition-all outline-none active:scale-95 focus-visible:ring-2"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {unreadMessagesCount > 0 && (
            <span
              aria-hidden="true"
              className="bg-danger ring-drive-surface absolute top-1.5 left-1 size-2 rounded-full ring-2"
            />
          )}
        </button>
      ) : (
        <>
          <div
            aria-hidden="true"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-40 bg-black/15"
          />
          <nav
            aria-label="Thanh tiện ích"
            className="border-line/80 bg-drive-surface/95 animate-in fade-in slide-in-from-right-3 fixed top-1/2 right-2.5 z-40 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-full border p-1.5 shadow-xl backdrop-blur-md duration-150 select-none"
          >
            {COMPANION_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const badgeCount = tool.id === 'messages' ? unreadMessagesCount : 0;
              const accessibleLabel =
                badgeCount > 0 ? `${tool.label} (${badgeCount} chưa đọc)` : tool.label;

              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onSelect(tool.id);
                  }}
                  aria-label={accessibleLabel}
                  title={accessibleLabel}
                  className="hover:bg-surface-2 focus-visible:ring-surface-tint/40 relative flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors outline-none active:scale-95 focus-visible:ring-2"
                >
                  <Icon className={`size-5 ${tool.iconColor}`} aria-hidden="true" />
                  {badgeCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="bg-danger absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold text-white shadow-2xs"
                    >
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                </button>
              );
            })}

            <span aria-hidden="true" className="bg-line/70 my-0.5 h-px w-6" />

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Thu gọn thanh tiện ích"
              title="Thu gọn"
              className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-surface-tint/40 flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
