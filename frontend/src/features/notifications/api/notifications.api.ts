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

export function deleteNotification(id: string): Promise<void> {
  return apiClient.delete(`/notifications/${id}`).then((response) => response.data);
}

export function deleteAllNotifications(): Promise<void> {
  return apiClient.delete('/notifications').then((response) => response.data);
}

export function streamNotifications(onNotification: (notification: NotificationResponse) => void) {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }

  const source = new EventSource('/api/notifications/stream', { withCredentials: true });

  source.onmessage = (event) => {
    try {
      const notification = JSON.parse(event.data) as NotificationResponse;
      onNotification(notification);
    } catch {
      // Ignore malformed SSE messages
    }
  };

  source.onerror = () => {
    // Native EventSource auto-reconnects on drop.
    // Clean up when explicitly closed to avoid noisy terminal logs.
    if (source.readyState === EventSource.CLOSED) {
      source.close();
    }
  };

  return () => source.close();
}
