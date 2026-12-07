'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { refreshAuthenticatedUserPermissions } from '@/features/auth/api/http-client';
import {
  fetchNotifications,
  fetchUnreadCount,
  streamNotifications,
} from '@/features/notifications/api/notifications.api';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import { notification } from '@/lib/notification';
import { useAuthSessionStore } from '@/stores/auth.store';

export function useNotifications() {
  const queryClient = useQueryClient();
  const user = useAuthSessionStore((state) => state.user);
  const addNotification = useNotificationsStore((state) => state.addNotification);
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
    refetchInterval: 60_000,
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

  const userId = user?.id;

  useEffect(() => {
    if (!userId) {
      return;
    }

    return streamNotifications(
      (notificationData) => {
        addNotification(notificationData);
        queryClient.setQueryData<number>(['notifications-unread-count'], (prev = 0) => prev + 1);
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });

        if (notificationData.type?.startsWith('CYCLE_PROPOSAL_')) {
          void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.proposals() });
          void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
        }

        notification.info(notificationData.title, {
          description: notificationData.message,
        });
      },
      () => {
        void refreshAuthenticatedUserPermissions(true);
      },
    );
  }, [userId, addNotification, queryClient]);

  return {
    notifications: notificationsQuery.data ?? [],
    unreadCount: unreadCountQuery.data ?? 0,
  };
}
