import type { Metadata } from 'next';

import { ProgramsView } from '@/features/programs/components/programs-view';

export const metadata: Metadata = {
  description: 'Quản lý và lọc các chương trình Kỹ sư Tài năng theo từng khoa, ngành đào tạo',
  title: 'Chương trình theo khoa | KSTN IUH',
};

export default function FacultiesPage() {
  return <ProgramsView />;
}
