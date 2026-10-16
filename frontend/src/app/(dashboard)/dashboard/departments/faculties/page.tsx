import type { Metadata } from 'next';

import { FacultiesView } from '@/features/departments/components/faculties-view';

export const metadata: Metadata = {
  description: 'Quản lý danh sách các khoa và cán bộ, giảng viên trực thuộc từng khoa',
  title: 'Quản lý Khoa | KSTN IUH',
};

export default function FacultiesPage() {
  return <FacultiesView />;
}
