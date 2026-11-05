import type { Metadata } from 'next';

import { MajorsView } from '@/features/departments/components/majors-view';

export const metadata: Metadata = {
  description: 'Quản lý tài khoản giảng viên theo ngành và phân công vai trò cho từng tài khoản',
  title: 'Giảng viên theo ngành | KSTN IUH',
};

export default function MajorsPage() {
  return <MajorsView />;
}
