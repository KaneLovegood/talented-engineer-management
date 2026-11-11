import type { Metadata } from 'next';

import { FacultiesView } from '@/features/departments/components/faculties-view';

export const metadata: Metadata = {
  description: 'Quản lý thông tin khoa, ngành trực thuộc và các hoạt động đào tạo KSTN',
  title: 'Quản lý khoa | KSTN IUH',
};

export default function FacultiesPage() {
  return <FacultiesView />;
}
