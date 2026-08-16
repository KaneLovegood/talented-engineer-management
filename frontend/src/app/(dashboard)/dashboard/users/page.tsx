import type { Metadata } from 'next';

import { UsersManagementView } from '@/features/users/components/users-management-view';

export const metadata: Metadata = {
  title: 'Quản lý tài khoản | KSTN IUH',
  description: 'Quản lý tài khoản người dùng và phân quyền vai trò trên hệ thống KSTN',
};

export default function UsersPage() {
  return <UsersManagementView />;
}
