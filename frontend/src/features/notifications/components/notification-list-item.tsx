'use client';

import { Check, Trash2 } from 'lucide-react';
import React from 'react';

import {
  getNotificationTypeBadge,
  relativeTime,
} from '@/features/notifications/lib/notification-view-helpers';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { cn } from '@/lib/utils';

interface NotificationListItemProps {
  notif: NotificationResponse;
  onItemClick: (notif: NotificationResponse) => void;
  onMarkRead: (id: string, e?: React.MouseEvent) => void;
  onDeleteOne: (id: string, e?: React.MouseEvent) => void;
}

export function NotificationListItem({
  notif,
  onItemClick,
  onMarkRead,
  onDeleteOne,
}: NotificationListItemProps) {
  const badge = getNotificationTypeBadge(notif.type);
  const BadgeIcon = badge.icon;
  const supplementItems = Array.isArray(notif.data?.supplementItems)
    ? (notif.data.supplementItems as unknown[]).map(String)
    : [];

  return (
    <li
      onClick={() => onItemClick(notif)}
      className={cn(
        'group relative flex cursor-pointer items-start justify-between gap-4 p-4 transition-colors',
        notif.read ? 'hover:bg-slate-50/80' : 'bg-blue-50/30 hover:bg-blue-50/50',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        {/* Status Dot / Indicator */}
        <div className="mt-1.5 flex shrink-0 items-center justify-center">
          {!notif.read ? (
            <span className="size-2.5 rounded-full bg-blue-600 shadow-xs" />
          ) : (
            <span className="size-2 rounded-full bg-slate-200" />
          )}
        </div>

        {/* Content Area */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                badge.className,
              )}
            >
              <BadgeIcon className="size-3" />
              <span>{badge.label}</span>
            </span>

            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500">{relativeTime(notif.createdAt)}</span>
          </div>

          <h4
            className={cn(
              'text-sm leading-snug',
              notif.read ? 'font-medium text-slate-700' : 'font-bold text-slate-900',
            )}
          >
            {notif.title}
          </h4>

          <p className="text-xs leading-relaxed whitespace-pre-line text-slate-600">
            {notif.message}
          </p>

          {/* Supplementary Items if requested */}
          {notif.type === 'APPLICATION_NEEDS_SUPPLEMENT' && supplementItems.length > 0 && (
            <div className="mt-2 space-y-1 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
              <p className="font-semibold text-amber-950 dark:text-amber-50">
                Các tiêu chí cần bổ sung:
              </p>
              <ul className="list-disc space-y-0.5 pl-4 text-xs">
                {supplementItems.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex shrink-0 items-center gap-1 pt-1 opacity-80 transition-opacity group-hover:opacity-100">
        {!notif.read && (
          <button
            type="button"
            onClick={(e) => onMarkRead(notif.id, e)}
            title="Đánh dấu đã đọc"
            aria-label="Đánh dấu đã đọc"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-emerald-600"
          >
            <Check className="size-4" />
          </button>
        )}
        <button
          type="button"
          onClick={(e) => onDeleteOne(notif.id, e)}
          title="Xóa thông báo"
          aria-label="Xóa thông báo"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  );
}
