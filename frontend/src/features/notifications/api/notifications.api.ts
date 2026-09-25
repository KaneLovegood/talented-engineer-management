'use client';

import { apiClient } from '@/features/auth/api/auth.api';
import type {
  NotificationResponse,
  UnreadCountResponse,
} from '@/features/notifications/types/notifications.types';

export async function fetchNotifications(): Promise<NotificationResponse[]> {
  const response = await apiClient.get<NotificationResponse[]>('/notifications');
  return response.data;
}

export async function fetchUnreadCount(): Promise<number> {
  const response = await apiClient.get<UnreadCountResponse>('/notifications/unread-count');
  return response.data.count;
}

export function markNotificationRead(id: string): Promise<void> {
  return apiClient.patch(`/notifications/${id}/read`).then((response) => response.data);
}

export function markAllNotificationsRead(): Promise<void> {
  return apiClient.patch('/notifications/mark-all-read').then((response) => response.data);
}

export function streamNotifications(onNotification: (notification: NotificationResponse) => void) {
  const source = new EventSource('/api/notifications/stream');

  source.onmessage = (event) => {
    try {
      const notification = JSON.parse(event.data) as NotificationResponse;
      onNotification(notification);
    } catch {
      // Ignore malformed SSE messages
    }
  };

  source.onerror = (error) => {
    if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console
      console.error('SSE connection error', error);
    }
  };

  return () => source.close();
}
