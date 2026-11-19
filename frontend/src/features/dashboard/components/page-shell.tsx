'use client';

import type { CSSProperties, ReactNode } from 'react';

import { DashboardHeader } from '@/components/layout/header';
import { DashboardSidebar } from '@/components/layout/sidebar';
import { SidebarProvider, useSidebar } from '@/components/layout/sidebar-context';
import { StudentBottomNav } from '@/components/layout/student-bottom-nav';
import { SystemAnnouncementBanner } from '@/components/layout/system-announcement-banner';
import { AiAssistantDrawer } from '@/features/ai-assistant/components/ai-assistant-drawer';
import { AiSpotlightTour } from '@/features/ai-assistant/components/ai-spotlight-tour';
import { DashboardRouteBoundary } from '@/features/auth/components/dashboard-route-boundary';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { FloatingChatWidget } from '@/features/chat/components/floating-chat-widget';
import { CompanionPanel } from '@/features/companion-panel/components/companion-panel';

interface DashboardPageShellProps {
  children: ReactNode;
}

function DashboardShellContent({
  children,
  isLoggingOut,
  logout,
  user,
}: {
  children: ReactNode;
  isLoggingOut?: boolean;
  logout?: () => Promise<void>;
  user: {
    avatarUrl?: string | null;
    name: string;
    permissions?: readonly string[];
    roleCodes: readonly RoleCode[];
  };
}) {
  const { isCollapsed } = useSidebar();
  const isStudent = user.roleCodes.includes('STUDENT');

  return (
    <div
      className="dashboard-page-shell"
      style={
        {
          '--sidebar-width': isCollapsed ? '4rem' : '15rem',
        } as CSSProperties
      }
    >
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
      <CompanionPanel />
      <AiAssistantDrawer />
      <AiSpotlightTour />
      <FloatingChatWidget />
      {isStudent && <StudentBottomNav permissions={user.permissions} roleCodes={user.roleCodes} />}
      <DashboardRouteBoundary permissions={user.permissions} roleCodes={user.roleCodes}>
        {children}
      </DashboardRouteBoundary>
    </div>
  );
}

export function DashboardPageShell({ children }: DashboardPageShellProps) {
  return (
    <DashboardSession>
      {({ user, isLoggingOut, logout }) => (
        <SidebarProvider>
          <DashboardShellContent user={user} isLoggingOut={isLoggingOut} logout={logout}>
            {children}
          </DashboardShellContent>
        </SidebarProvider>
      )}
    </DashboardSession>
  );
}
