import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AdmissionCycleTemplateView } from '@/features/admission-cycles/components/admission-cycle-template-view';

export const metadata: Metadata = {
  description: 'Thiết kế bố cục mẫu đơn xét tuyển (Canvas) cho đợt tuyển sinh.',
  title: 'Thiết kế mẫu đơn xét tuyển | IUH KSTN',
};

export default function AdmissionCycleTemplatePage() {
  return (
    <Suspense fallback={null}>
      <AdmissionCycleTemplateView />
    </Suspense>
  );
}
