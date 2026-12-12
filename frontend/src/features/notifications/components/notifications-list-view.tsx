'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Search, Trash2, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { PageHeader } from '@/components/ui/page-header';
import { getAdmissionCycle } from '@/features/admission-cycles/api/admission-cycles.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  deleteAllNotifications,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/features/notifications/api/notifications.api';
import { NotificationListItem } from '@/features/notifications/components/notification-list-item';
import { useNotifications } from '@/features/notifications/hooks/use-notifications';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { listProgramClasses } from '@/features/programs/api/programs.api';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { notification as toast } from '@/lib/notification';
import { cn } from '@/lib/utils';

type FilterTab = 'ALL' | 'UNREAD' | 'READ';

export function NotificationsListView() {
  const router = useRouter();
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const queryClient = useQueryClient();
  useNotifications();

  const notifications = useNotificationsStore((state) => state.notifications);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const markAllReadStore = useNotificationsStore((state) => state.markAllRead);
  const markReadStore = useNotificationsStore((state) => state.markRead);
  const deleteNotificationStore = useNotificationsStore((state) => state.deleteNotification);
  const deleteAllStore = useNotificationsStore((state) => state.deleteAllNotifications);

  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab') as FilterTab | null;
  const [filterTab, setFilterTab] = useState<FilterTab>(
    rawTab && ['ALL', 'UNREAD', 'READ'].includes(rawTab) ? rawTab : 'ALL',
  );

  useEffect(() => {
    syncWorkspaceQueryParam('tab', filterTab, 'ALL');
  }, [filterTab]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [isDeleteAllModalOpen, setIsDeleteAllModalOpen] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const readCount = notifications.length - unreadCount;

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (filterTab === 'UNREAD' && item.read) {
        return false;
      }
      if (filterTab === 'READ' && !item.read) {
        return false;
      }

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const titleMatch = item.title?.toLowerCase().includes(query);
        const msgMatch = item.message?.toLowerCase().includes(query);
        return titleMatch || msgMatch;
      }
      return true;
    });
  }, [notifications, filterTab, searchTerm]);

  const handleMarkAllRead = async () => {
    try {
      setIsMarkingAll(true);
      await markAllNotificationsRead();
      markAllReadStore();
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Đã đánh dấu tất cả thông báo là đã đọc');
    } catch {
      toast.error('Không thể đánh dấu đã đọc tất cả');
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleDeleteAll = async () => {
    setIsDeleteAllModalOpen(false);
    try {
      setIsDeletingAll(true);
      await deleteAllNotifications();
      deleteAllStore();
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Đã xóa tất cả thông báo');
    } catch {
      toast.error('Không thể xóa tất cả thông báo');
    } finally {
      setIsDeletingAll(false);
    }
  };

  const handleMarkRead = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await markNotificationRead(id);
      markReadStore(id);
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Silently handle
    }
  };

  const handleDeleteOne = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await deleteNotification(id);
      deleteNotificationStore(id);
      void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Đã xóa thông báo');
    } catch {
      toast.error('Không thể xóa thông báo');
    }
  };

  const handleItemClick = async (notif: NotificationResponse) => {
    if (!notif.read) {
      void handleMarkRead(notif.id);
    }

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

  return (
    <main className="bg-bg text-fg min-h-dvh pb-32 transition-[padding-left] duration-200 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] px-3 pt-16 sm:px-4 lg:px-6">
        <div className="space-y-6">
          <PageHeader
            icon={Bell}
            title="Danh sách thông báo"
            subtitle="Quản lý và theo dõi tất cả các thông báo liên quan đến xét tuyển, học tập và hệ thống"
            actions={
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleMarkAllRead}
                    disabled={isMarkingAll}
                    className="h-8 gap-1.5 rounded-lg border-slate-300 text-xs font-semibold"
                  >
                    <Check className="size-3.5 text-emerald-600" />
                    <span>Đánh dấu tất cả đã đọc</span>
                  </Button>
                )}
                {notifications.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsDeleteAllModalOpen(true)}
                    disabled={isDeletingAll}
                    className="h-8 gap-1.5 rounded-lg border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="size-3.5 text-rose-600" />
                    <span>Xóa tất cả</span>
                  </Button>
                )}
              </div>
            }
          />

          {/* Filter Bar & Search */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterTab('ALL')}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                  filterTab === 'ALL'
                    ? 'bg-accent text-accent-on shadow-xs'
                    : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                )}
              >
                <span>Tất cả</span>
                <span
                  className={cn(
                    'py-0.2 rounded-full px-1.5 text-[10px] font-bold',
                    filterTab === 'ALL' ? 'bg-accent-on/15 text-accent-on' : 'bg-surface-3 text-fg',
                  )}
                >
                  {notifications.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilterTab('UNREAD')}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                  filterTab === 'UNREAD'
                    ? 'bg-accent text-accent-on shadow-xs'
                    : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                )}
              >
                <span>Chưa đọc</span>
                {unreadCount > 0 && (
                  <span
                    className={cn(
                      'py-0.2 rounded-full px-1.5 text-[10px] font-bold',
                      filterTab === 'UNREAD'
                        ? 'bg-accent-on/15 text-accent-on'
                        : 'bg-rose-100 text-rose-700',
                    )}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setFilterTab('READ')}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                  filterTab === 'READ'
                    ? 'bg-accent text-accent-on shadow-xs'
                    : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                )}
              >
                <span>Đã đọc</span>
                <span
                  className={cn(
                    'py-0.2 rounded-full px-1.5 text-[10px] font-bold',
                    filterTab === 'READ'
                      ? 'bg-accent-on/15 text-accent-on'
                      : 'bg-surface-3 text-fg',
                  )}
                >
                  {readCount}
                </span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm thông báo..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pr-8 pl-9 text-xs transition-all placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Notifications List */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {filteredNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                  <Bell className="size-7" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-slate-800">
                  Không có thông báo nào
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {searchTerm
                    ? 'Không tìm thấy thông báo phù hợp với từ khóa tìm kiếm.'
                    : filterTab === 'UNREAD'
                      ? 'Bạn đã đọc tất cả thông báo.'
                      : 'Hệ thống chưa ghi nhận thông báo nào cho tài khoản này.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {filteredNotifications.map((notif) => (
                  <NotificationListItem
                    key={notif.id}
                    notif={notif}
                    onItemClick={handleItemClick}
                    onMarkRead={handleMarkRead}
                    onDeleteOne={handleDeleteOne}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isDeleteAllModalOpen}
        onClose={() => setIsDeleteAllModalOpen(false)}
        onConfirm={() => void handleDeleteAll()}
        title="Xóa toàn bộ thông báo"
        description="Bạn có chắc chắn muốn xóa toàn bộ thông báo không? Hành động này không thể hoàn tác."
        confirmText="Xóa tất cả"
        cancelText="Hủy"
        variant="danger"
        isLoading={isDeletingAll}
      />
    </main>
  );
}
