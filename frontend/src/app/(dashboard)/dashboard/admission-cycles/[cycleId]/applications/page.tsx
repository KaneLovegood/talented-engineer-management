import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AdmissionCycleApplicationsView } from '@/features/admission-cycles/components/admission-cycle-applications-view';

export const metadata: Metadata = {
  description: 'Quản lý và thẩm định hồ sơ ứng tuyển của sinh viên theo đợt xét duyệt.',
  title: 'Danh sách hồ sơ ứng tuyển | IUH KSTN',
};

export default function AdmissionCycleApplicationsPage() {
  return (
    <Suspense fallback={null}>
      <AdmissionCycleApplicationsView />
    </Suspense>
  );
}
