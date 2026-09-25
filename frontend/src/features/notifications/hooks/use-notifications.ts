'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import {
  fetchNotifications,
  fetchUnreadCount,
  streamNotifications,
} from '@/features/notifications/api/notifications.api';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export function useNotifications() {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);
  const addNotification = useNotificationsStore((state) => state.addNotification);
  const incrementUnread = useNotificationsStore((state) => state.incrementUnread);
  const setNotifications = useNotificationsStore((state) => state.setNotifications);
  const setUnreadCount = useNotificationsStore((state) => state.setUnreadCount);

  const unreadCountQuery = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: fetchUnreadCount,
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    enabled: !!user,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (notificationsQuery.data) {
      setNotifications(notificationsQuery.data);
    }
  }, [notificationsQuery.data, setNotifications]);

  useEffect(() => {
    if (unreadCountQuery.data !== undefined) {
      setUnreadCount(unreadCountQuery.data);
    }
  }, [unreadCountQuery.data, setUnreadCount]);

  useEffect(() => {
    if (!user) {
      return;
    }

    return streamNotifications((notificationData) => {
      addNotification(notificationData);
      incrementUnread();
      queryClient.setQueryData<number>(['notifications-unread-count'], (prev = 0) => prev + 1);

      notification.info(notificationData.title, {
        description: notificationData.message,
      });
    });
  }, [user, addNotification, incrementUnread, queryClient]);

  return {
    notifications: notificationsQuery.data ?? [],
    unreadCount: unreadCountQuery.data ?? 0,
  };
}
