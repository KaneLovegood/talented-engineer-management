import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { AuthSessionProvider } from '@/features/auth/components/auth-session-provider';
import { DashboardProviders } from '@/features/dashboard/components/dashboard-providers';
import { DashboardPageShell } from '@/features/dashboard/components/page-shell';

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardProviders>
      <AuthSessionProvider>
        <DashboardPageShell>{children}</DashboardPageShell>
      </AuthSessionProvider>
    </DashboardProviders>
  );
}
