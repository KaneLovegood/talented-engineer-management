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

export function streamNotifications(
  onNotification: (notification: NotificationResponse) => void,
  onPermissionsUpdated?: () => void,
) {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }

  let disposed = false;
  let source: EventSource | null = null;

  const connect = () => {
    if (disposed) {
      return;
    }
    source = new EventSource('/api/notifications/stream', { withCredentials: true });

    source.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as Record<string, unknown>;
        if (parsed?.type === 'PERMISSIONS_UPDATED') {
          onPermissionsUpdated?.();
          return;
        }
        onNotification(parsed as unknown as NotificationResponse);
      } catch {
        // Ignore malformed SSE messages
      }
    };

    source.addEventListener('permissions.updated', () => {
      onPermissionsUpdated?.();
    });

    source.onerror = () => {
      // Native EventSource auto-reconnects on drop.
      // Clean up when explicitly closed to avoid noisy terminal logs.
      if (source && source.readyState === EventSource.CLOSED) {
        source.close();
      }
    };
  };

  let loadHandler: (() => void) | undefined;
  if (typeof document !== 'undefined' && document.readyState !== 'complete') {
    loadHandler = () => connect();
    window.addEventListener('load', loadHandler, { once: true });
  } else {
    connect();
  }

  return () => {
    disposed = true;
    if (loadHandler) {
      window.removeEventListener('load', loadHandler);
    }
    source?.close();
  };
}
