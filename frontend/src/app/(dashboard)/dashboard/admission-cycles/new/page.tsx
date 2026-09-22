import { Suspense } from 'react';

import { AdmissionCycleCreateView } from '@/features/admission-cycles/components/admission-cycle-create-view';

export default function NewAdmissionCyclePage() {
  return (
    <Suspense fallback={null}>
      <AdmissionCycleCreateView />
    </Suspense>
  );
}
