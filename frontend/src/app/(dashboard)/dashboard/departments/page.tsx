import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  description:
    'Quản lý danh sách giảng viên theo khoa và danh sách sinh viên theo từng ngành đào tạo',
  title: 'Quản lý Khoa & Ngành | KSTN IUH',
};

export default function DepartmentsPage() {
  redirect('/dashboard/departments/faculties');
}
