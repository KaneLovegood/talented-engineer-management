import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ProgramClassDetailView } from '@/features/programs/components/program-class-detail-view';

export const metadata: Metadata = {
  description: 'Danh sách sinh viên và quản lý lớp Kỹ sư tài năng.',
  title: 'Chi tiết lớp KSTN | IUH KSTN',
};

export default function ProgramClassDetailPage() {
  return (
    <Suspense fallback={null}>
      <ProgramClassDetailView />
    </Suspense>
  );
}
