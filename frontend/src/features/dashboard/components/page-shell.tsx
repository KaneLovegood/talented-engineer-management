'use client';

import { type CSSProperties, type ReactNode, Suspense } from 'react';

import { DashboardHeader } from '@/components/layout/header';
import { DashboardSidebar } from '@/components/layout/sidebar';
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
  SidebarProvider,
  useSidebar,
} from '@/components/layout/sidebar-context';
import { StudentBottomNav } from '@/components/layout/student-bottom-nav';
import { SystemAnnouncementBanner } from '@/components/layout/system-announcement-banner';
import { AiAssistantDrawer } from '@/features/ai-assistant/components/ai-assistant-drawer';
import { AiSpotlightTour } from '@/features/ai-assistant/components/ai-spotlight-tour';
import { DashboardRouteBoundary } from '@/features/auth/components/dashboard-route-boundary';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { CompanionPanel } from '@/features/companion-panel/components/companion-panel';
import { CriterionPreviewModalHost } from '@/features/scoring/components/scoring-criteria/criterion/criterion-preview-modal';
import { WorkspaceStackedSheetPeek } from '@/features/workspace-tabs/components/workspace-stacked-sheet-peek';
import { WorkspaceTabsController } from '@/features/workspace-tabs/components/workspace-tabs-controller';
import { resolveStackedBackTab } from '@/features/workspace-tabs/lib/stacked-tab';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';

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
    id: string;
    name: string;
    permissions?: readonly string[];
    roleCodes: readonly RoleCode[];
  };
}) {
  const { isCollapsed } = useSidebar();
  const isStudent = user.roleCodes.includes('STUDENT');
  const hasStackedBackTab = useWorkspaceTabsStore(
    (state) =>
      state.isHydrated &&
      Boolean(resolveStackedBackTab(state.tabs, state.activeTabId, state.drafts)),
  );

  const handleLogout = logout
    ? async () => {
        useWorkspaceTabsStore.getState().resetOnLogout(user.id);
        await logout();
      }
    : undefined;

  return (
    <div
      className="dashboard-page-shell"
      data-stacked-tab={hasStackedBackTab ? 'true' : undefined}
      style={
        {
          '--sidebar-width': isCollapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH,
        } as CSSProperties
      }
    >
      <Suspense fallback={null}>
        <WorkspaceTabsController userId={user.id} />
      </Suspense>
      <div data-dashboard-chrome="" className="contents">
        <DashboardHeader
          roleCodes={user.roleCodes}
          userName={user.name}
          avatarUrl={user.avatarUrl}
          isLoggingOut={isLoggingOut}
          onLogout={handleLogout}
        />
        <SystemAnnouncementBanner />
        <DashboardSidebar
          isLoggingOut={isLoggingOut}
          onLogout={handleLogout}
          permissions={user.permissions}
          roleCodes={user.roleCodes}
        />
        <CompanionPanel />
        {isStudent && (
          <StudentBottomNav permissions={user.permissions} roleCodes={user.roleCodes} />
        )}
        <WorkspaceStackedSheetPeek />
      </div>
      <AiAssistantDrawer />
      <AiSpotlightTour />
      <CriterionPreviewModalHost />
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
