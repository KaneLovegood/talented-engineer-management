import { Suspense } from 'react';

import { AdmissionCycleDetailView } from '@/features/admission-cycles/components/admission-cycle-detail-view';

export default function AdmissionCycleDetailPage() {
  return (
    <Suspense fallback={null}>
      <AdmissionCycleDetailView />
    </Suspense>
  );
}
