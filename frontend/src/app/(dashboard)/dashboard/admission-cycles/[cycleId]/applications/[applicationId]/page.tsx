import type { Metadata } from 'next';
import { Suspense } from 'react';

import { ApplicationDetailView } from '@/features/admission-cycles/components/application-detail-view';

export const metadata: Metadata = {
  description: 'Xem chi tiết hồ sơ xét tuyển của sinh viên và danh sách tiêu chí đã nộp.',
  title: 'Chi tiết hồ sơ xét tuyển | IUH KSTN',
};

export default function AdmissionCycleApplicationDetailPage() {
  return (
    <Suspense fallback={null}>
      <ApplicationDetailView />
    </Suspense>
  );
}
