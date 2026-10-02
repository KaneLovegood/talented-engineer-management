'use client';

import type { ReactNode } from 'react';

import { DashboardHeader } from '@/components/layout/header';
import { DashboardSidebar } from '@/components/layout/sidebar';
import { SidebarProvider } from '@/components/layout/sidebar-context';
import { DashboardRouteBoundary } from '@/features/auth/components/dashboard-route-boundary';
import { DashboardSession } from '@/features/auth/components/dashboard-session';

interface DashboardPageShellProps {
  children: ReactNode;
}

export function DashboardPageShell({ children }: DashboardPageShellProps) {
  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <SidebarProvider>
          <div className="dashboard-page-shell">
            <DashboardHeader
              roleCodes={user.roleCodes}
              userName={user.name}
              avatarUrl={(user as Record<string, any>).avatarUrl}
              isLoggingOut={isLoggingOut}
              onLogout={logout}
            />
            <DashboardSidebar
              isLoggingOut={isLoggingOut}
              onLogout={logout}
              permissions={user.permissions}
              roleCodes={user.roleCodes}
            />
            <DashboardRouteBoundary permissions={user.permissions} roleCodes={user.roleCodes}>
              {children}
            </DashboardRouteBoundary>
          </div>
        </SidebarProvider>
      )}
    </DashboardSession>
  );
}
