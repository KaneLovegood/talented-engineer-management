'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Bell, Check, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { getAdmissionCycle } from '@/features/admission-cycles/api/admission-cycles.api';
import { minimizeAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  deleteAllNotifications,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/features/notifications/api/notifications.api';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { listProgramClasses } from '@/features/programs/api/programs.api';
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
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const notifications = useNotificationsStore((state) => state.notifications);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const markAllRead = useNotificationsStore((state) => state.markAllRead);
  const markRead = useNotificationsStore((state) => state.markRead);
  const deleteNotificationFromStore = useNotificationsStore((state) => state.deleteNotification);
  const deleteAllNotificationsFromStore = useNotificationsStore(
    (state) => state.deleteAllNotifications,
  );

  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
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

    // Hồ sơ sinh viên (kể cả yêu cầu bổ sung) luôn mở thẳng chi tiết hồ sơ
    // để sinh viên thấy ngay tiêu chí cần bổ sung và nộp lại minh chứng.
    if (notif.data?.applicationId) {
      const appId = String(notif.data.applicationId);
      const cycleId = notif.data?.cycleId ? String(notif.data.cycleId) : null;
      if (!isStudent && cycleId) {
        if (notif.type === 'APPLICATION_SUBMITTED') {
          router.push(
            `/dashboard/admission-cycles/${encodeURIComponent(cycleId)}/applications?appTab=pending`,
          );
        } else {
          router.push(
            `/dashboard/admission-cycles/${encodeURIComponent(cycleId)}/applications?id=${encodeURIComponent(appId)}`,
          );
        }
      } else {
        router.push(
          cycleId
            ? `/dashboard/applications?id=${encodeURIComponent(appId)}&cycleId=${encodeURIComponent(cycleId)}`
            : `/dashboard/applications?id=${encodeURIComponent(appId)}`,
        );
      }
    } else if (
      notif.type === 'CYCLE_PROPOSAL_SUBMITTED' ||
      notif.type === 'CYCLE_PROPOSAL_FORWARDED' ||
      notif.type === 'CYCLE_PROPOSAL_DECIDED_BY_RECTOR' ||
      notif.type === 'CYCLE_PROPOSAL_RESULT_RETURNED' ||
      notif.type === 'CYCLE_PROPOSAL_APPROVED_BY_RECTOR' ||
      notif.type === 'CYCLE_PROPOSAL_REJECTED'
    ) {
      const classId = notif.data?.classId ? String(notif.data.classId) : null;
      const cycleIdParam = notif.data?.cycleId
        ? `?cycleId=${encodeURIComponent(String(notif.data.cycleId))}`
        : '';
      let programId = notif.data?.programId ? String(notif.data.programId) : null;

      if (classId && programId) {
        router.push(
          `/dashboard/programs/${encodeURIComponent(programId)}/classes/${encodeURIComponent(classId)}${cycleIdParam}`,
        );
        return;
      }

      try {
        if (!programId && notif.data?.cycleId) {
          const cycle = await getAdmissionCycle(String(notif.data.cycleId));
          programId = cycle?.programId ? String(cycle.programId) : null;
        }

        if (programId) {
          const classes = await listProgramClasses(programId);
          if (classes && classes.length > 0 && classes[0]?.id) {
            router.push(
              `/dashboard/programs/${encodeURIComponent(programId)}/classes/${encodeURIComponent(classes[0].id)}${cycleIdParam}`,
            );
            return;
          }
          router.push(`/dashboard/programs/${encodeURIComponent(programId)}`);
          return;
        }
      } catch {
        // Fallback below
      }

      router.push('/dashboard/final-results');
    } else if (
      notif.data?.classId ||
      notif.type === 'STUDENT_ADDED_TO_CLASS' ||
      notif.type === 'STUDENT_REMOVED_FROM_CLASS'
    ) {
      router.push('/dashboard/my-class');
    } else if (notif.type === 'RULE_SET_ACCESS_REQUESTED') {
      const ruleSetId = notif.data?.ruleSetId ? String(notif.data.ruleSetId) : null;
      if (ruleSetId) {
        router.push(`/dashboard/scoring?id=${encodeURIComponent(ruleSetId)}&modal=share`);
      } else if (notif.data?.actionUrl) {
        const url = String(notif.data.actionUrl);
        const separator = url.includes('?') ? '&' : '?';
        router.push(url.includes('modal=') ? url : `${url}${separator}modal=share`);
      } else {
        router.push('/dashboard/scoring');
      }
    } else if (notif.data?.actionUrl) {
      router.push(String(notif.data.actionUrl));
    } else if (notif.data?.ruleSetId) {
      router.push(`/dashboard/scoring?id=${encodeURIComponent(String(notif.data.ruleSetId))}`);
    } else if (notif.data?.cycleId) {
      router.push(`/dashboard/admission-cycles/${notif.data.cycleId}`);
    }
  };

  const recent = notifications.slice(0, 20);

  return (
    <div className="relative" ref={dropdownRef}>
      <SimpleTooltip side="bottom" content="Thông báo" sideOffset={6}>
        <button
          type="button"
          onClick={() => {
            if (!isOpen) {
              minimizeAiAssistant();
            }
            setIsOpen((prev) => !prev);
          }}
          aria-label="Thông báo"
          aria-expanded={isOpen}
          className="hover:bg-surface-3 focus-visible:ring-surface-tint/40 relative grid size-9 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
        >
          <Bell className="text-fg-subtle size-[18px]" />
          {unreadCount > 0 && (
            <span className="bg-danger absolute -top-1 -right-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full px-0.5 text-[10px] font-bold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </SimpleTooltip>

      {isOpen && (
        <div className="animate-in fade-in slide-in-from-top-2 border-line bg-surface fixed inset-x-3 top-16 z-50 mx-auto mt-2 max-w-sm rounded-xl border shadow-lg ring-1 ring-black/5 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:left-auto sm:mx-0 sm:w-80 sm:max-w-[calc(100vw-1rem)]">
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

          <div className="max-h-[calc(100dvh-12rem)] overflow-y-auto sm:max-h-80">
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

          <div className="border-line border-t p-2 text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                router.push('/dashboard/notifications');
              }}
              className="text-accent hover:bg-surface-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors"
            >
              <span>Xem tất cả thông báo</span>
              <ArrowRight className="size-3.5" />
            </button>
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
  const [expanded, setExpanded] = useState(false);
  const message = notification.message || '';
  const supplementItems = Array.isArray(notification.data?.supplementItems)
    ? (notification.data.supplementItems as unknown[]).map(String)
    : [];
  const isSupplement = notification.type === 'APPLICATION_NEEDS_SUPPLEMENT';
  // Chỉ hiện nút mở rộng khi nội dung dài hoặc có nhiều dòng / danh sách bổ sung.
  const isLongMessage =
    message.length > 110 || message.includes('\n') || supplementItems.length > 1;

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
        <div className="min-w-0 flex-1 space-y-0.5">
          <p
            className={cn(
              'text-sm',
              notification.read ? 'font-medium text-slate-600' : 'font-semibold text-slate-900',
            )}
          >
            {notification.title}
          </p>
          <p
            className={cn(
              'text-xs whitespace-pre-line text-slate-500',
              !expanded && 'line-clamp-2',
            )}
          >
            {message}
          </p>
          {isSupplement && supplementItems.length > 0 && expanded && (
            <ul className="mt-1 space-y-0.5 rounded-lg border border-orange-200/70 bg-orange-50/70 p-2 text-[11px] leading-relaxed text-orange-900">
              {supplementItems.map((item) => (
                <li key={item} className="flex gap-1.5">
                  <span aria-hidden="true">•</span>
                  <span className="min-w-0 flex-1">{item}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex items-center gap-2">
            <p className="text-[10px] text-slate-400">{relativeTime(notification.createdAt)}</p>
            {isLongMessage && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((prev) => !prev);
                }}
                aria-expanded={expanded}
                className="text-accent hover:bg-accent/10 rounded px-1 py-0.5 text-[11px] font-semibold transition-colors"
              >
                {expanded ? 'Thu gọn' : 'Xem thêm'}
              </button>
            )}
            {isSupplement && !expanded && supplementItems.length > 0 && (
              <span className="rounded-full border border-orange-200 bg-orange-50 px-1.5 py-px text-[10px] font-semibold text-orange-700">
                {supplementItems.length} tiêu chí
              </span>
            )}
          </div>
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
