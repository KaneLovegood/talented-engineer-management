import { Suspense } from 'react';

import { ApplicationsView } from '@/features/applications/components/applications-view';

export default function ApplicationsPage() {
  return (
    <Suspense fallback={null}>
      <ApplicationsView />
    </Suspense>
  );
}
