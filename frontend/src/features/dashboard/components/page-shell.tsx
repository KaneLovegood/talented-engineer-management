'use client';

import type { ReactNode } from 'react';

import { DashboardHeader } from '@/components/layout/header';
import { DashboardSidebar } from '@/components/layout/sidebar';
import { SidebarProvider } from '@/components/layout/sidebar-context';
import { StudentBottomNav } from '@/components/layout/student-bottom-nav';
import { SystemAnnouncementBanner } from '@/components/layout/system-announcement-banner';
import { DashboardRouteBoundary } from '@/features/auth/components/dashboard-route-boundary';
import { DashboardSession } from '@/features/auth/components/dashboard-session';

interface DashboardPageShellProps {
  children: ReactNode;
}

export function DashboardPageShell({ children }: DashboardPageShellProps) {
  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => {
        const isStudent = user.roleCodes.includes('STUDENT');

        return (
          <SidebarProvider>
            <div className="dashboard-page-shell">
              <DashboardHeader
                roleCodes={user.roleCodes}
                userName={user.name}
                avatarUrl={user.avatarUrl}
                isLoggingOut={isLoggingOut}
                onLogout={logout}
              />
              <SystemAnnouncementBanner />
              <DashboardSidebar
                isLoggingOut={isLoggingOut}
                onLogout={logout}
                permissions={user.permissions}
                roleCodes={user.roleCodes}
              />
              {isStudent && (
                <StudentBottomNav permissions={user.permissions} roleCodes={user.roleCodes} />
              )}
              <DashboardRouteBoundary permissions={user.permissions} roleCodes={user.roleCodes}>
                {children}
              </DashboardRouteBoundary>
            </div>
          </SidebarProvider>
        );
      }}
    </DashboardSession>
  );
}
