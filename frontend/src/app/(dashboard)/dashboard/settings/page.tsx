import type { Metadata } from 'next';

import { ProfileView } from '@/features/users/components/profile-view';

export const metadata: Metadata = {
  description: 'Cài đặt tài khoản và quyền riêng tư trên hệ thống KSTN IUH',
  title: 'Cài đặt tài khoản | IUH KSTN',
};

export default function SettingsPage() {
  return <ProfileView />;
}
