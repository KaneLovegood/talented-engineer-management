'use client';

import { useNotifications } from '@/features/notifications/hooks/use-notifications';

export function NotificationsProvider() {
  useNotifications();
  return null;
}
