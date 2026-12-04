import type { Metadata } from 'next';

import { MajorStudentsView } from '@/features/departments/components/major-students-view';

export const metadata: Metadata = {
  description: 'Quản lý danh sách sinh viên theo từng ngành đào tạo trên hệ thống KSTN IUH',
  title: 'Quản lý sinh viên | KSTN IUH',
};

export default function MajorStudentsPage() {
  return <MajorStudentsView />;
}
