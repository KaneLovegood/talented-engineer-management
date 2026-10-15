import type { Metadata } from 'next';

import { NotificationsListView } from '@/features/notifications/components/notifications-list-view';

export const metadata: Metadata = {
  title: 'Thông báo | KSTN IUH',
  description: 'Danh sách và quản lý thông báo hệ thống KSTN',
};

export default function NotificationsPage() {
  return <NotificationsListView />;
}
