'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { canAccessDashboardPath } from '@/features/auth/authorization';
import { notification } from '@/lib/notification';

import {
  EXTRA_SEARCH_ACTIONS,
  filterPermittedStartHubItems,
  MODULE_ITEMS,
  QUICK_ACTIONS,
  SEARCH_ONLY_ITEMS,
  selectDockModules,
  type StartHubItem,
} from '../lib/start-hub-catalog';
import {
  getPinnedShortcutIdsSnapshot,
  getServerPinnedShortcutsSnapshot,
  MAX_PINNED_SHORTCUTS,
  resetPinnedShortcutIds,
  savePinnedShortcutIds,
  subscribePinnedShortcuts,
} from '../lib/start-hub-shortcuts';

interface UseStartHubShortcutsOptions {
  userId: string | null;
  roleCodes: readonly string[];
  permissions?: readonly string[];
  canCreate: (resource: string) => boolean;
  canUpdate: (resource: string) => boolean;
}

export function useStartHubShortcuts({
  userId,
  roleCodes,
  permissions,
  canCreate,
  canUpdate,
}: UseStartHubShortcutsOptions) {
  const storedShortcutIds = useSyncExternalStore(
    subscribePinnedShortcuts,
    () => getPinnedShortcutIdsSnapshot(userId),
    getServerPinnedShortcutsSnapshot,
  );

  const isApproverLead = useMemo(
    () =>
      !roleCodes.includes('SYSTEM_ADMINISTRATOR') &&
      (Boolean(permissions?.includes('PROPOSAL_APPROVE')) ||
        roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
        roleCodes.includes('SCHOOL_LEADERSHIP')),
    [permissions, roleCodes],
  );

  const access = useMemo(() => {
    const canAccess = (p: string) => canAccessDashboardPath(roleCodes, p, permissions);
    return {
      canAccessCycles: canAccess('/dashboard/admission-cycles'),
      canAccessProposals: canAccess('/dashboard/final-results'),
      canAccessCalendar: canAccess('/dashboard/calendar'),
      canAccessNotifications: canAccess('/dashboard/notifications'),
      canAccessAppearance: canAccess('/dashboard/system-config/appearance'),
      permittedActions: filterPermittedStartHubItems(
        QUICK_ACTIONS,
        canAccess,
        canCreate,
        canUpdate,
      ),
      permittedExtraActions: filterPermittedStartHubItems(
        EXTRA_SEARCH_ACTIONS,
        canAccess,
        canCreate,
        canUpdate,
      ),
      permittedModules: filterPermittedStartHubItems(MODULE_ITEMS, canAccess, canCreate, canUpdate),
      permittedSearchOnlyItems: filterPermittedStartHubItems(
        SEARCH_ONLY_ITEMS,
        canAccess,
        canCreate,
        canUpdate,
      ),
    };
  }, [canCreate, canUpdate, permissions, roleCodes]);

  const defaultShortcutModules = useMemo(
    () => selectDockModules(access.permittedModules, MAX_PINNED_SHORTCUTS, isApproverLead),
    [access.permittedModules, isApproverLead],
  );

  const shortcutModules = useMemo(() => {
    if (storedShortcutIds === null) {
      return defaultShortcutModules;
    }
    const byId = new Map(access.permittedModules.map((item) => [item.id, item]));
    return storedShortcutIds
      .map((id) => byId.get(id))
      .filter((item): item is StartHubItem => Boolean(item));
  }, [access.permittedModules, defaultShortcutModules, storedShortcutIds]);

  const pinnedShortcutIds = useMemo(
    () => shortcutModules.map((item) => item.id),
    [shortcutModules],
  );

  const handleTogglePinnedShortcut = useCallback(
    (moduleId: string) => {
      if (!userId) {
        return;
      }
      const current = [...pinnedShortcutIds];
      if (current.includes(moduleId)) {
        savePinnedShortcutIds(
          userId,
          current.filter((id) => id !== moduleId),
        );
        return;
      }
      if (current.length >= MAX_PINNED_SHORTCUTS) {
        notification.warning(
          `Chỉ có thể ghim tối đa ${MAX_PINNED_SHORTCUTS} lối tắt trên trang chủ.`,
        );
        return;
      }
      savePinnedShortcutIds(userId, [...current, moduleId]);
    },
    [pinnedShortcutIds, userId],
  );

  const handleResetShortcuts = useCallback(() => {
    if (!userId) {
      return;
    }
    resetPinnedShortcutIds(userId);
  }, [userId]);

  return {
    ...access,
    isApproverLead,
    shortcutModules,
    pinnedShortcutIds,
    isCustomShortcuts: storedShortcutIds !== null,
    maxShortcuts: MAX_PINNED_SHORTCUTS,
    handleTogglePinnedShortcut,
    handleResetShortcuts,
  };
}
