'use client';

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

import type { NotificationResponse } from '@/features/notifications/types/notifications.types';

interface NotificationsState {
  unreadCount: number;
  notifications: NotificationResponse[];
  addNotification: (notification: NotificationResponse) => void;
  incrementUnread: () => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  deleteNotification: (id: string) => void;
  deleteAllNotifications: () => void;
  setUnreadCount: (count: number) => void;
  setNotifications: (notifications: NotificationResponse[]) => void;
}

export const useNotificationsStore = create<NotificationsState>()(
  devtools(
    (set, get) => ({
      notifications: [],
      unreadCount: 0,
      addNotification: (notification) => {
        const current = get().notifications;
        return set({
          notifications: [notification, ...current],
          unreadCount: get().unreadCount + 1,
        });
      },
      incrementUnread: () => set((state) => ({ unreadCount: state.unreadCount + 1 })),
      markAllRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
          unreadCount: 0,
        })),
      markRead: (id: string) =>
        set((state) => ({
          notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
          unreadCount: Math.max(0, state.unreadCount - 1),
        })),
      deleteNotification: (id: string) =>
        set((state) => {
          const target = state.notifications.find((n) => n.id === id);
          return {
            notifications: state.notifications.filter((n) => n.id !== id),
            unreadCount:
              target && !target.read ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
          };
        }),
      deleteAllNotifications: () =>
        set({
          notifications: [],
          unreadCount: 0,
        }),
      setUnreadCount: (count: number) => set({ unreadCount: count }),
      setNotifications: (notifications) => set({ notifications }),
    }),
    { name: 'notifications-store' },
  ),
);
