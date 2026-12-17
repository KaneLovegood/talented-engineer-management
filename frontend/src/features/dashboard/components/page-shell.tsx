'use client';

import dynamic from 'next/dynamic';
import { type CSSProperties, type ReactNode, Suspense } from 'react';

import { DashboardHeader } from '@/components/layout/header';
import { DashboardSidebar } from '@/components/layout/sidebar';
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
  SidebarProvider,
  useSidebar,
} from '@/components/layout/sidebar-context';
import { StudentMaintenanceScreen } from '@/components/layout/student-maintenance-screen';
import { SystemAnnouncementBanner } from '@/components/layout/system-announcement-banner';
import { useAiAssistantStore } from '@/features/ai-assistant/ai-assistant.store';
import { DashboardRouteBoundary } from '@/features/auth/components/dashboard-route-boundary';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { CompanionPanel } from '@/features/companion-panel/components/companion-panel';
import { CriterionPreviewModalHost } from '@/features/scoring/components/scoring-criteria/criterion/criterion-preview-modal-host';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { WorkspaceStackedSheetPeek } from '@/features/workspace-tabs/components/workspace-stacked-sheet-peek';
import { WorkspaceTabsController } from '@/features/workspace-tabs/components/workspace-tabs-controller';
import { resolveStackedBackTab } from '@/features/workspace-tabs/lib/stacked-tab';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';

const StudentBottomNav = dynamic(
  () => import('@/components/layout/student-bottom-nav').then((m) => m.StudentBottomNav),
  { ssr: false },
);

const AiAssistantDrawer = dynamic(
  () =>
    import('@/features/ai-assistant/components/ai-assistant-drawer').then(
      (m) => m.AiAssistantDrawer,
    ),
  { ssr: false },
);

const AiSpotlightTour = dynamic(
  () =>
    import('@/features/ai-assistant/components/ai-spotlight-tour').then((m) => m.AiSpotlightTour),
  { ssr: false },
);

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
  const {
    config,
    isFetching: isCheckingMaintenance,
    refetch: recheckMaintenance,
  } = useSystemConfig();
  const isAiOpen = useAiAssistantStore((state) => state.isOpen);
  const hasActiveTour = useAiAssistantStore((state) => state.activeTour !== null);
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

  if (isStudent && config.maintenanceMode) {
    return (
      <StudentMaintenanceScreen
        config={config}
        isChecking={isCheckingMaintenance}
        isLoggingOut={isLoggingOut}
        onLogout={handleLogout}
        onRecheck={() => {
          void recheckMaintenance();
        }}
      />
    );
  }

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
      {isAiOpen ? <AiAssistantDrawer /> : null}
      {hasActiveTour ? <AiSpotlightTour /> : null}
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
