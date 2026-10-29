import type { ReactNode } from 'react';

import { DashboardProviders } from '@/features/dashboard/components/dashboard-providers';

export default function CriterionPreviewLayout({ children }: { children: ReactNode }) {
  return <DashboardProviders>{children}</DashboardProviders>;
}
