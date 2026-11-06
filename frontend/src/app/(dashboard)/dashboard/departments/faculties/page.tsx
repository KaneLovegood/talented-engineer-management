import type { Metadata } from 'next';

import { FacultiesView } from '@/features/departments/components/faculties-view';

export const metadata: Metadata = {
  description: 'Quản lý nhân sự, giảng viên và thông tin các khoa đào tạo',
  title: 'Nhân sự theo khoa | KSTN IUH',
};

export default function FacultiesPage() {
  return <FacultiesView />;
}
