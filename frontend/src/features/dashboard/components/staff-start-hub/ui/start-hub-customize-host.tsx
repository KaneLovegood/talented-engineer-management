'use client';

import type { CustomizeDrawerTab } from '../hooks/use-staff-start-hub';
import { useStartHubAppearance } from '../hooks/use-start-hub-appearance';
import type { StartHubItem } from '../lib/start-hub-catalog';
import { StartHubCustomizeDrawer } from './start-hub-customize-drawer';

export interface StartHubCustomizeHostProps {
  userId: string | null;
  activeTab: CustomizeDrawerTab;
  onTabChange: (tab: CustomizeDrawerTab) => void;
  onClose: () => void;
  canAccessAppearance: boolean;
  allModules: StartHubItem[];
  pinnedShortcutIds: readonly string[];
  maxShortcuts: number;
  isCustomShortcuts: boolean;
  onToggleShortcut: (moduleId: string) => void;
  onResetShortcuts: () => void;
  onSelectModule: (mod: StartHubItem, inNewTab: boolean) => void;
}

/** Lazy-loaded host bundling appearance theme hook + Chrome palette picker only when opened. */
export function StartHubCustomizeHost({
  userId,
  activeTab,
  onTabChange,
  onClose,
  canAccessAppearance,
  allModules,
  pinnedShortcutIds,
  maxShortcuts,
  isCustomShortcuts,
  onToggleShortcut,
  onResetShortcuts,
  onSelectModule,
}: StartHubCustomizeHostProps) {
  const appearance = useStartHubAppearance(userId, true);

  return (
    <StartHubCustomizeDrawer
      activeTab={activeTab}
      onTabChange={onTabChange}
      onClose={onClose}
      theme={appearance.theme}
      currentMode={appearance.currentMode}
      saveStatus={appearance.status}
      isResettingTheme={appearance.isResetting}
      canAccessAppearance={canAccessAppearance}
      onThemeChange={appearance.handleThemeChange}
      onModeChange={appearance.handleModeChange}
      onResetTheme={appearance.handleResetTheme}
      onRetryThemeSave={appearance.retrySave}
      allModules={allModules}
      pinnedShortcutIds={pinnedShortcutIds}
      maxShortcuts={maxShortcuts}
      isCustomShortcuts={isCustomShortcuts}
      onToggleShortcut={onToggleShortcut}
      onResetShortcuts={onResetShortcuts}
      onSelectModule={onSelectModule}
    />
  );
}
