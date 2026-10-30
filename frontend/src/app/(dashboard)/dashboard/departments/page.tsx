import type { Metadata } from 'next';

import { DepartmentLanding } from '@/features/departments/components/department-landing';

export const metadata: Metadata = {
  description:
    'Quản lý danh sách giảng viên theo khoa và danh sách sinh viên theo từng ngành đào tạo',
  title: 'Quản lý Khoa & Ngành | KSTN IUH',
};

export default function DepartmentsPage() {
  return <DepartmentLanding />;
}
