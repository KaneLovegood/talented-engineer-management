'use client';

import type { ReactNode } from 'react';

import { DashboardHeader } from '@/components/layout/header';
import { DashboardSidebar } from '@/components/layout/sidebar';
import { SidebarProvider } from '@/components/layout/sidebar-context';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useOwnProfile } from '@/features/profile/hooks/profile.queries';

interface DashboardPageShellProps {
  children: ReactNode;
}

export function DashboardPageShell({ children }: DashboardPageShellProps) {
  const { data: profile } = useOwnProfile();

  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <SidebarProvider>
          <div className="dashboard-page-shell">
            <DashboardHeader
              roleCodes={user.roleCodes}
              userName={user.name}
              avatarUrl={profile?.avatarUrl ?? null}
              isLoggingOut={isLoggingOut}
              onLogout={logout}
            />
            <DashboardSidebar
              isLoggingOut={isLoggingOut}
              onLogout={logout}
              permissions={user.permissions}
              roleCodes={user.roleCodes}
            />
            {children}
          </div>
        </SidebarProvider>
      )}
    </DashboardSession>
  );
}
