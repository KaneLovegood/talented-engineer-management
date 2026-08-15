'use client';

import type { ReactNode } from 'react';

import { DashboardHeader } from '@/components/layout/header';
import { DashboardSidebar } from '@/components/layout/sidebar';
import { DashboardSession } from '@/features/auth/components/dashboard-session';

interface DashboardPageShellProps {
  children: ReactNode;
}

export function DashboardPageShell({ children }: DashboardPageShellProps) {
  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <div className="dashboard-page-shell">
          <DashboardHeader roleCodes={user.roleCodes} userName={user.name} />
          <DashboardSidebar
            isLoggingOut={isLoggingOut}
            onLogout={logout}
            roleCodes={user.roleCodes}
          />
          {children}
        </div>
      )}
    </DashboardSession>
  );
}
