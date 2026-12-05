'use client';

import { Bell, CalendarDays, LayoutGrid, Palette, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import type { CustomizeDrawerTab, ShortcutBadge } from '../hooks/use-staff-start-hub';
import type { StartHubItem } from '../lib/start-hub-catalog';

interface StartHubTopBarProps {
  allModules: StartHubItem[];
  shortcutBadges: Record<string, ShortcutBadge>;
  unreadCount: number;
  canAccessCalendar: boolean;
  canAccessNotifications: boolean;
  onSelectModule: (mod: StartHubItem, inNewTab: boolean) => void;
  onOpenCustomize: (tab: CustomizeDrawerTab) => void;
}

export function StartHubTopBar({
  allModules,
  shortcutBadges,
  unreadCount,
  canAccessCalendar,
  canAccessNotifications,
  onSelectModule,
  onOpenCustomize,
}: StartHubTopBarProps) {
  const [appsOpen, setAppsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!appsOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setAppsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAppsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [appsOpen]);

  return (
    <div className="flex w-full items-center justify-end gap-1 sm:gap-1.5">
      {canAccessCalendar ? (
        <Link
          href="/dashboard/calendar"
          className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent hidden h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-2 sm:inline-flex"
        >
          <CalendarDays aria-hidden="true" className="size-3.5" />
          <span>Lịch</span>
        </Link>
      ) : null}

      {canAccessNotifications ? (
        <Link
          href="/dashboard/notifications"
          className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent hidden h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-2 sm:inline-flex"
        >
          <Bell aria-hidden="true" className="size-3.5" />
          <span>Thông báo</span>
          {unreadCount > 0 ? (
            <span className="bg-accent-soft text-accent rounded-full px-1.5 py-0.5 text-xs leading-none font-semibold tabular-nums">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : null}
        </Link>
      ) : null}

      <button
        type="button"
        onClick={() => onOpenCustomize('appearance')}
        aria-label="Chỉnh màu và lối tắt trang chủ"
        title="Chỉnh màu và lối tắt"
        className="text-fg-muted hover:bg-surface-2 hover:text-accent focus-visible:outline-accent inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 sm:hidden"
      >
        <Palette aria-hidden="true" className="size-4" />
        <span>Chỉnh màu</span>
      </button>

      {allModules.length > 0 ? (
        <div ref={popoverRef} className="relative">
          <button
            type="button"
            onClick={() => setAppsOpen((prev) => !prev)}
            aria-expanded={appsOpen}
            aria-haspopup="dialog"
            aria-label="Tất cả mục quản lý"
            title="Tất cả mục quản lý"
            className={`focus-visible:outline-accent grid size-9 cursor-pointer place-items-center rounded-full transition-colors focus-visible:outline-2 ${
              appsOpen
                ? 'bg-accent-soft text-accent'
                : 'text-fg-muted hover:bg-surface-2 hover:text-fg'
            }`}
          >
            <LayoutGrid aria-hidden="true" className="size-[18px]" />
          </button>

          {appsOpen ? (
            <div
              role="dialog"
              aria-label="Tất cả mục quản lý"
              className="border-line bg-surface animate-in fade-in slide-in-from-top-1.5 absolute top-full right-0 z-30 mt-2 w-[min(340px,calc(100vw-2rem))] rounded-3xl border p-3 shadow-xl duration-150"
            >
              <div className="mb-2 flex items-center justify-between px-1.5">
                <span className="text-fg text-xs font-semibold">
                  Tất cả mục quản lý ({allModules.length})
                </span>
                <button
                  type="button"
                  onClick={() => setAppsOpen(false)}
                  aria-label="Đóng danh sách mục"
                  className="text-fg-muted hover:bg-surface-2 hover:text-fg grid size-7 cursor-pointer place-items-center rounded-full transition-colors"
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </div>

              <div className="grid max-h-[min(360px,55dvh)] grid-cols-3 gap-1 overflow-y-auto pr-0.5">
                {allModules.map((mod) => {
                  const Icon = mod.icon;
                  const badge = shortcutBadges[mod.id];
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      title={mod.description}
                      onClick={(event) => {
                        setAppsOpen(false);
                        onSelectModule(mod, event.ctrlKey || event.metaKey);
                      }}
                      className="hover:bg-surface-2 focus-visible:outline-accent group flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-1.5 py-2.5 text-center transition-colors focus-visible:outline-2"
                    >
                      <span className="bg-surface-2 text-accent group-hover:bg-accent-soft relative grid size-10 place-items-center rounded-full transition-colors">
                        <Icon aria-hidden="true" className="size-[18px]" />
                        {badge ? (
                          <span
                            className={`ring-surface absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs leading-none font-bold text-white tabular-nums ring-2 ${
                              badge.tone === 'warn' ? 'bg-amber-600' : 'bg-accent text-accent-on'
                            }`}
                          >
                            {badge.count > 99 ? '99+' : badge.count}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-fg line-clamp-2 text-xs leading-tight font-medium">
                        {mod.shortTitle ?? mod.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="border-line mt-2 flex items-center justify-between border-t pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAppsOpen(false);
                    onOpenCustomize('shortcuts');
                  }}
                  className="text-accent hover:bg-accent-soft/60 focus-visible:outline-accent cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2"
                >
                  Tùy chỉnh lối tắt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAppsOpen(false);
                    onOpenCustomize('appearance');
                  }}
                  className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2"
                >
                  <Palette aria-hidden="true" className="size-3.5" />
                  <span>Đổi màu</span>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
