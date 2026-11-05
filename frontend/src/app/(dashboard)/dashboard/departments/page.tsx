import type { Metadata } from 'next';

import { DepartmentLanding } from '@/features/departments/components/department-landing';

export const metadata: Metadata = {
  description: 'Điều hướng đến chương trình theo khoa hoặc tài khoản giảng viên theo ngành',
  title: 'Quản lý học vụ | KSTN IUH',
};

export default function DepartmentsPage() {
  return <DepartmentLanding />;
}
