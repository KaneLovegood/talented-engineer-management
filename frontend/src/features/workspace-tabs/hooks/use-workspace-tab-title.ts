'use client';

import { useEffect } from 'react';

import { useWorkspaceTabsStore } from '../workspace-tabs.store';

/** Updates the active workspace tab's display title when a detail/form page resolves its entity name. */
export function useWorkspaceTabTitle(title?: string | null): void {
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const isHydrated = useWorkspaceTabsStore((state) => state.isHydrated);
  const setTabCustomTitle = useWorkspaceTabsStore((state) => state.setTabCustomTitle);

  useEffect(() => {
    if (!isHydrated || !activeTabId || !title?.trim()) {
      return;
    }
    setTabCustomTitle(activeTabId, title);
  }, [activeTabId, isHydrated, setTabCustomTitle, title]);
}
