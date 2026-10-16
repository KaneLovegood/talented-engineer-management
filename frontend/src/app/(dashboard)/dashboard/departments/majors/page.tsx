import type { Metadata } from 'next';

import { MajorsView } from '@/features/departments/components/majors-view';

export const metadata: Metadata = {
  description: 'Quản lý danh sách các ngành đào tạo và danh sách sinh viên theo ngành',
  title: 'Quản lý Ngành | KSTN IUH',
};

export default function MajorsPage() {
  return <MajorsView />;
}
