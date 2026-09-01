import type { Metadata } from 'next';

import { ProfileView } from '@/features/users/components/profile-view';

export const metadata: Metadata = {
  description: 'Thông tin tài khoản và cài đặt cá nhân trên hệ thống KSTN IUH',
  title: 'Trang cá nhân | IUH KSTN',
};

export default function ProfilePage() {
  return <ProfileView />;
}
