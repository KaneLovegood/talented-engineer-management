'use client';

import { ArrowRight, Bell, History, type LucideIcon } from 'lucide-react';
import Link from 'next/link';

import { relativeTime } from '@/features/notifications/lib/notification-view-helpers';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { cn } from '@/lib/utils';

export type FeedFilter = 'all' | 'unread';

export interface ResumeEntry {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  variant: 'draft' | 'open-tab' | 'recent' | 'suggested';
  href: string;
  tabId?: string;
  actionId?: string;
  icon: LucideIcon;
}

interface StartHubContextPanelsProps {
  resumeEntries: ResumeEntry[];
  isFreshSession: boolean;
  feedItems: NotificationResponse[];
  feedFilter: FeedFilter;
  unreadCount: number;
  onFeedFilterChange: (filter: FeedFilter) => void;
  onSelectResume: (entry: ResumeEntry, inNewTab: boolean) => void;
  onSelectNotification: (notif: NotificationResponse, inNewTab: boolean) => void;
}

function getResumeBadgeClassName(variant: ResumeEntry['variant']): string {
  if (variant === 'draft') {
    return 'bg-warn/15 text-warn';
  }
  if (variant === 'open-tab' || variant === 'suggested') {
    return 'bg-accent-soft/75 text-accent';
  }
  return 'bg-surface-2 text-fg-muted';
}

export function StartHubContextPanels({
  resumeEntries,
  isFreshSession,
  feedItems,
  feedFilter,
  unreadCount,
  onFeedFilterChange,
  onSelectResume,
  onSelectNotification,
}: StartHubContextPanelsProps) {
  return (
    <div className="grid w-full grid-cols-1 items-stretch gap-3.5 md:grid-cols-2">
      {/* Left panel: Previous / Ongoing work */}
      <section
        aria-labelledby="start-hub-resume-heading"
        className="border-line/55 bg-surface-2/75 flex min-w-0 flex-col gap-2.5 rounded-2xl border p-3.5"
      >
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2
            id="start-hub-resume-heading"
            className="text-fg-muted inline-flex items-center gap-1.5 text-xs font-bold"
          >
            <History aria-hidden="true" className="text-accent size-3.5 shrink-0" />
            <span>Tiếp tục việc đang làm</span>
          </h2>
          <span className="text-fg-subtle text-[11px] font-medium">
            {isFreshSession ? 'Gợi ý bắt đầu phiên' : 'Từ phiên hiện tại'}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-1.5">
          {resumeEntries.length > 0 ? (
            resumeEntries.map((entry) => {
              const Icon = entry.icon;
              const isDraft = entry.variant === 'draft';
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={(event) => onSelectResume(entry, event.ctrlKey || event.metaKey)}
                  className={cn(
                    'focus-visible:outline-accent flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-2',
                    isDraft
                      ? 'border-warn/30 bg-warn-soft hover:border-warn/60'
                      : 'border-line/50 bg-surface hover:border-accent/45 hover:bg-accent-soft/30',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-lg',
                      isDraft ? 'bg-warn/15 text-warn' : 'bg-accent-soft/75 text-accent',
                    )}
                  >
                    <Icon className="size-3.5" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="text-fg block truncate text-xs font-semibold">
                      {entry.title}
                    </span>
                    <span className="text-fg-muted block truncate text-[11px]">
                      {entry.subtitle}
                    </span>
                  </span>

                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap',
                      getResumeBadgeClassName(entry.variant),
                    )}
                  >
                    {entry.badge}
                  </span>
                </button>
              );
            })
          ) : (
            <div className="border-line/50 bg-surface/60 text-fg-subtle flex flex-1 items-center justify-center rounded-xl border border-dashed px-3 py-6 text-center text-xs">
              Chưa có tác vụ gần đây trong phiên làm việc.
            </div>
          )}
        </div>
      </section>

      {/* Right panel: Latest live changes from SSE notifications */}
      <section
        aria-labelledby="start-hub-feed-heading"
        className="border-line/55 bg-surface-2/75 flex min-w-0 flex-col gap-2.5 rounded-2xl border p-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h2
            id="start-hub-feed-heading"
            className="text-fg-muted inline-flex items-center gap-2 text-xs font-bold"
          >
            <span
              aria-hidden="true"
              className="bg-ok ring-ok/20 size-1.5 shrink-0 rounded-full ring-4"
            />
            <span>Thay đổi mới nhất</span>
          </h2>

          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Lọc thay đổi mới nhất"
              className="bg-surface-3/70 inline-flex items-center rounded-full p-0.5"
            >
              <button
                type="button"
                onClick={() => onFeedFilterChange('all')}
                className={cn(
                  'focus-visible:outline-accent cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-2',
                  feedFilter === 'all'
                    ? 'bg-surface text-fg shadow-2xs'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => onFeedFilterChange('unread')}
                className={cn(
                  'focus-visible:outline-accent cursor-pointer rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-2',
                  feedFilter === 'unread'
                    ? 'bg-surface text-fg shadow-2xs'
                    : 'text-fg-muted hover:text-fg',
                )}
              >
                Chưa đọc{unreadCount > 0 ? ` (${unreadCount > 99 ? '99+' : unreadCount})` : ''}
              </button>
            </div>

            <Link
              href="/dashboard/notifications"
              className="text-accent hover:bg-accent-soft/50 focus-visible:outline-accent inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-2"
            >
              <span>Tất cả</span>
              <ArrowRight aria-hidden="true" className="size-3" />
            </Link>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1.5">
          {feedItems.length > 0 ? (
            feedItems.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={(event) => onSelectNotification(notif, event.ctrlKey || event.metaKey)}
                className="border-line/50 bg-surface hover:border-accent/45 hover:bg-accent-soft/30 focus-visible:outline-accent flex w-full cursor-pointer items-start gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-2"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1.5 size-1.5 shrink-0 rounded-full',
                    notif.read ? 'bg-line-strong/60' : 'bg-accent',
                  )}
                />

                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'line-clamp-1 block text-xs leading-snug',
                      notif.read ? 'text-fg-muted font-medium' : 'text-fg font-semibold',
                    )}
                  >
                    {notif.title}
                  </span>
                  <span className="text-fg-muted mt-0.5 block truncate text-[11px]">
                    {notif.message
                      ? `${notif.message} · ${relativeTime(notif.createdAt)}`
                      : relativeTime(notif.createdAt)}
                  </span>
                </span>
              </button>
            ))
          ) : (
            <div className="border-line/50 bg-surface/60 text-fg-subtle flex flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-3 py-6 text-center text-xs">
              <Bell aria-hidden="true" className="text-fg-subtle/70 size-4" />
              <span>
                {feedFilter === 'unread'
                  ? 'Bạn đã xem hết mọi thay đổi mới nhất.'
                  : 'Chưa có cập nhật mới nào trong hệ thống.'}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
