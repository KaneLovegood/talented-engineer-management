import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ProgramDetailView } from '@/features/programs/components/program-detail-view';

export const metadata: Metadata = {
  description: 'Chi tiết chương trình đào tạo và danh sách lớp Kỹ sư tài năng.',
  title: 'Chi tiết chương trình KSTN | IUH KSTN',
};

export default function ProgramDetailPage() {
  return (
    <Suspense fallback={null}>
      <ProgramDetailView />
    </Suspense>
  );
}
