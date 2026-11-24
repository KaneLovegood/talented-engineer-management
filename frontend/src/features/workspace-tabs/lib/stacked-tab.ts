import type { WorkspacePersistedState, WorkspaceTab } from '../types';
import { hasActiveDraftForTab } from './route-meta';

/**
 * Resolves the underlying workspace tab that should peek behind the active sheet
 * when the user is working on a secondary/child tab.
 *
 * Returns `null` on a single tab or when the user is on the base (first, non-child) tab.
 */
export function resolveStackedBackTab(
  tabs: readonly WorkspaceTab[],
  activeTabId: string,
  drafts: WorkspacePersistedState['drafts'],
): WorkspaceTab | null {
  if (tabs.length <= 1) {
    return null;
  }

  const activeIndex = tabs.findIndex((tab) => tab.id === activeTabId);
  if (activeIndex === -1) {
    return null;
  }

  const activeTab = tabs[activeIndex];

  if (activeTab.openerTabId) {
    const openerTab = tabs.find(
      (tab) => tab.id === activeTab.openerTabId && tab.id !== activeTab.id,
    );
    if (openerTab) {
      return openerTab;
    }
  }

  if (activeIndex > 0) {
    const unfinishedDraftTab = tabs.find(
      (tab) => tab.id !== activeTab.id && hasActiveDraftForTab(tab, drafts),
    );
    return unfinishedDraftTab ?? tabs[activeIndex - 1];
  }

  return null;
}
