'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { COMPANION_TOOLS } from '@/features/companion-panel/components/companion-rail';
import type { CompanionTool } from '@/features/companion-panel/types/companion.types';
import { cn } from '@/lib/utils';

interface CompanionDrawerProps {
  activeTool?: CompanionTool | null;
  title: string;
  onClose: () => void;
  onSelectTool?: (tool: CompanionTool) => void;
  unreadMessagesCount?: number;
  pendingTasksCount?: number;
  fullView?: boolean;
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

export function CompanionDrawer({
  activeTool = null,
  title,
  onClose,
  onSelectTool,
  unreadMessagesCount = 0,
  pendingTasksCount = 0,
  fullView = false,
  children,
}: CompanionDrawerProps) {
  const panel = useRef<HTMLElement>(null);
  const isMobile = useSyncExternalStore(subscribeToViewport, mobileViewport, () => false);
  const isModal = isMobile || fullView;
  useEffect(() => {
    if (!isModal) {
      return;
    }
    const previousFocus = fullView
      ? panel.current
          ?.closest('[data-companion-full-view]')
          ?.querySelector<HTMLElement>('[data-companion-full-view-trigger]')
      : (document.activeElement as HTMLElement | null);
    const previousOverflow = document.body.style.overflow;
    if (!fullView) {
      document.body.style.overflow = 'hidden';
    }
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
      if (!fullView) {
        document.body.style.overflow = previousOverflow;
      }
      document.removeEventListener('keydown', trap);
      previousFocus?.focus({ preventScroll: true });
    };
  }, [fullView, isModal]);
  return (
    <>
      <div
        className={cn(
          'bg-fg/20 fixed inset-0',
          fullView ? 'z-[175] print:hidden' : 'z-50 lg:hidden',
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={panel}
        tabIndex={-1}
        role={isModal ? 'dialog' : undefined}
        aria-modal={isModal ? true : undefined}
        aria-label={title}
        data-appearance-companion
        data-companion-full-view-drawer={fullView ? '' : undefined}
        onKeyDown={(event) => {
          if (fullView && event.key === 'Escape' && !event.defaultPrevented) {
            event.preventDefault();
            event.stopPropagation();
            onClose();
          }
        }}
        className={cn(
          'border-line/70 bg-surface fixed inset-x-3 top-3 bottom-3 flex flex-col overflow-hidden rounded-[24px] border shadow-2xs outline-none lg:left-auto lg:w-[22.5rem]',
          fullView
            ? 'z-[180] lg:right-3 print:hidden'
            : 'z-50 lg:top-16 lg:right-14 lg:bottom-[0.875rem] lg:z-30',
        )}
      >
        {/* Drawer Header */}
        <div className="border-line/50 flex h-13 shrink-0 items-center justify-between gap-2 border-b px-3.5 lg:h-12 lg:px-5">
          {/* Desktop heading */}
          {!fullView && (
            <h2 className="text-fg-subtle hidden text-[11px] font-semibold tracking-wider uppercase lg:block">
              {title}
            </h2>
          )}

          {/* Mobile 1-tap tool switcher + active tool title */}
          <div className={cn('flex min-w-0 items-center gap-2', !fullView && 'lg:hidden')}>
            {onSelectTool ? (
              <div
                role="tablist"
                aria-label="Chuyển đổi tiện ích"
                className="flex shrink-0 items-center gap-1"
              >
                {COMPANION_TOOLS.map((tool) => {
                  const Icon = tool.icon;
                  const normalizedActive = activeTool === 'contacts' ? 'messages' : activeTool;
                  const isActive = normalizedActive === tool.id;
                  const badgeCount =
                    tool.id === 'messages'
                      ? unreadMessagesCount
                      : tool.id === 'tasks'
                        ? pendingTasksCount
                        : 0;
                  const badgeClass =
                    tool.id === 'tasks' ? 'bg-accent text-accent-on' : 'bg-danger text-white';
                  const label =
                    badgeCount > 0
                      ? tool.id === 'tasks'
                        ? `${tool.label} (${badgeCount} việc cần làm)`
                        : `${tool.label} (${badgeCount} chưa đọc)`
                      : tool.label;

                  return (
                    <button
                      key={tool.id}
                      type="button"
                      role="tab"
                      data-companion-tool={tool.id}
                      aria-selected={isActive}
                      aria-label={label}
                      title={label}
                      onClick={() => onSelectTool(tool.id)}
                      className={`focus-visible:ring-surface-tint/40 relative flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 ${
                        isActive
                          ? 'bg-drive-blue-container text-drive-blue-on-container shadow-2xs'
                          : 'text-fg-muted hover:bg-surface-2'
                      }`}
                    >
                      <Icon
                        className={`size-4.5 ${isActive ? 'text-inherit' : tool.iconColor}`}
                        aria-hidden="true"
                      />
                      {badgeCount > 0 && (
                        <span
                          aria-hidden="true"
                          className={`${badgeClass} absolute top-0.5 right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-1 text-[9px] leading-none font-bold`}
                        >
                          {badgeCount > 99 ? '99+' : badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <span aria-hidden="true" className="bg-line/70 h-4 w-px shrink-0" />
            <h2 className="text-fg truncate text-xs font-semibold">{title}</h2>
          </div>

          <SimpleTooltip side="bottom" content="Đóng (Esc)">
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng tiện ích"
              className="text-fg-subtle hover:bg-surface-3 hover:text-fg focus-visible:ring-surface-tint/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 lg:size-8"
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
