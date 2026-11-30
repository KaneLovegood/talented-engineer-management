import type { ReactNode } from 'react';

import { PreviewCompanion } from '@/features/companion-panel/components/preview-companion';
import { DashboardProviders } from '@/features/dashboard/components/dashboard-providers';

export default function PreviewLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardProviders>
      {children}
      <PreviewCompanion />
    </DashboardProviders>
  );
}
