'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import {
  deleteAllNotifications,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/features/notifications/api/notifications.api';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { cn } from '@/lib/utils';

function relativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = Date.now();
  const diffMs = now - date.getTime();

  if (diffMs < 60_000) {
    return 'vừa mới';
  }
  if (diffMs < 3_600_000) {
    return `${Math.floor(diffMs / 60_000)} phút trước`;
  }
  if (diffMs < 86_400_000) {
    return `${Math.floor(diffMs / 3_600_000)} giờ trước`;
  }
  return `${Math.floor(diffMs / 86_400_000)} ngày trước`;
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const router = useRouter();
  const notifications = useNotificationsStore((state) => state.notifications);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const markAllRead = useNotificationsStore((state) => state.markAllRead);
  const markRead = useNotificationsStore((state) => state.markRead);
  const deleteNotificationFromStore = useNotificationsStore((state) => state.deleteNotification);
  const deleteAllNotificationsFromStore = useNotificationsStore(
    (state) => state.deleteAllNotifications,
  );

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      markAllRead();
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Silently handle — will be caught by SSE reconnection or manual refresh
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      markRead(id);
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Silently handle
    }
  };

  const handleDeleteAll = async () => {
    try {
      await deleteAllNotifications();
      deleteAllNotificationsFromStore();
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Silently handle
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNotification(id);
      deleteNotificationFromStore(id);
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Silently handle
    }
  };

  const handleItemClick = async (notif: NotificationResponse) => {
    if (!notif.read) {
      void handleMarkRead(notif.id);
    }
    setIsOpen(false);

    if (
      notif.data?.classId ||
      notif.type === 'STUDENT_ADDED_TO_CLASS' ||
      notif.type === 'STUDENT_REMOVED_FROM_CLASS'
    ) {
      router.push('/dashboard/my-class');
    } else if (
      notif.type === 'CYCLE_PROPOSAL_SUBMITTED' ||
      notif.type === 'CYCLE_PROPOSAL_FORWARDED' ||
      notif.type === 'CYCLE_PROPOSAL_APPROVED_BY_RECTOR' ||
      notif.type === 'CYCLE_PROPOSAL_REJECTED'
    ) {
      router.push(
        notif.data?.cycleId
          ? `/dashboard/final-results?cycleId=${notif.data.cycleId}`
          : '/dashboard/final-results',
      );
    } else if (notif.data?.cycleId) {
      router.push(`/dashboard/admission-cycles/${notif.data.cycleId}`);
    } else if (notif.data?.applicationId) {
      router.push('/dashboard/applications');
    }
  };

  const recent = notifications.slice(0, 20);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Thông báo"
        className="hover:bg-surface-3 focus-visible:ring-surface-tint/40 relative grid size-9 place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
      >
        <Bell className="text-fg-subtle size-[18px]" />
        {unreadCount > 0 && (
          <span className="bg-danger absolute -top-1 -right-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full px-0.5 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="animate-in fade-in slide-in-from-top-2 border-line bg-surface absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1rem)] rounded-xl border shadow-lg ring-1 ring-black/5">
          <div className="border-line border-b px-3 py-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Thông báo</h3>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    title="Đánh dấu tất cả đã đọc"
                    aria-label="Đánh dấu tất cả đã đọc"
                    className="text-accent hover:bg-surface-2 flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium transition-colors"
                  >
                    <Check className="size-3" />
                    <span>Đã đọc</span>
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteAll}
                    title="Xóa tất cả thông báo"
                    aria-label="Xóa tất cả thông báo"
                    className="text-danger hover:bg-danger/10 flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium transition-colors"
                  >
                    <Trash2 className="size-3" />
                    <span>Xóa hết</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {recent.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">Chưa có thông báo nào.</div>
            ) : (
              <ul className="divide-line-strong/20 divide-y">
                {recent.map((notif) => (
                  <NotificationItem
                    key={notif.id}
                    notification={notif}
                    onClick={() => handleItemClick(notif)}
                    onMarkRead={handleMarkRead}
                    onDelete={handleDelete}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationItem({
  notification,
  onClick,
  onMarkRead: _onMarkRead,
  onDelete,
}: {
  notification: NotificationResponse;
  onClick: () => void;
  onMarkRead: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  return (
    <li
      onClick={onClick}
      className={cn(
        'group relative cursor-pointer p-3 transition-colors',
        notification.read ? 'hover:bg-surface-2/50' : 'bg-accent/5 hover:bg-accent/10',
      )}
    >
      <div className="flex items-start gap-2.5">
        {!notification.read && <span className="bg-accent mt-1.5 size-2 shrink-0 rounded-full" />}
        <div className="flex-1 space-y-0.5">
          <p
            className={cn(
              'text-sm',
              notification.read ? 'font-medium text-slate-600' : 'font-semibold text-slate-900',
            )}
          >
            {notification.title}
          </p>
          <p className="line-clamp-2 text-xs text-slate-500">{notification.message}</p>
          <p className="text-[10px] text-slate-400">{relativeTime(notification.createdAt)}</p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void onDelete(notification.id);
          }}
          title="Xóa thông báo"
          aria-label="Xóa thông báo"
          className="text-fg-muted hover:text-danger hover:bg-surface-3 shrink-0 rounded p-1 transition-colors"
        >
          <X className="size-4" />
        </button>
      </div>
    </li>
  );
}
