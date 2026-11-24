'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { getWorkspaceIcon, hasActiveDraftForTab } from '../lib/route-meta';
import { resolveStackedBackTab } from '../lib/stacked-tab';
import { useWorkspaceTabsStore } from '../workspace-tabs.store';

/**
 * Stacked-sheet top peek rendered behind the active dashboard `<main>` sheet whenever the user
 * is working inside a child or secondary tab, making the underlying parent tab visibly accessible.
 */
export function WorkspaceStackedSheetPeek() {
  const router = useRouter();
  const tabs = useWorkspaceTabsStore((state) => state.tabs);
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const drafts = useWorkspaceTabsStore((state) => state.drafts);
  const isHydrated = useWorkspaceTabsStore((state) => state.isHydrated);
  const activateTab = useWorkspaceTabsStore((state) => state.activateTab);

  if (!isHydrated) {
    return null;
  }

  const backTab = resolveStackedBackTab(tabs, activeTabId, drafts);
  if (!backTab) {
    return null;
  }

  const BackIcon = getWorkspaceIcon(backTab.iconKey);
  const backTabTitle = backTab.customTitle || backTab.title;
  const backTabHasDraft = hasActiveDraftForTab(backTab, drafts);

  const handleSwitchToBackTab = () => {
    const href = activateTab(backTab.id);
    if (href) {
      router.push(href);
    }
  };

  return (
    <div className="workspace-stacked-peek hidden lg:flex">
      <button
        type="button"
        onClick={handleSwitchToBackTab}
        title={`Quay lại tab "${backTabTitle}"`}
        className="group focus-visible:ring-accent/40 flex h-full w-full min-w-0 cursor-pointer items-center gap-2 rounded-t-[18px] px-4 text-left text-xs outline-none focus-visible:ring-2"
      >
        <ArrowLeft
          aria-hidden="true"
          className="text-fg-subtle group-hover:text-accent size-3.5 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
        />
        <BackIcon
          aria-hidden="true"
          className="text-fg-muted group-hover:text-accent size-3.5 shrink-0 transition-colors"
        />
        <span className="text-fg-muted hidden shrink-0 xl:inline">
          {backTabHasDraft ? 'Đang tạm rời:' : 'Tab trước:'}
        </span>
        <span className="text-fg group-hover:text-accent truncate font-semibold transition-colors">
          {backTabTitle}
        </span>
        {backTabHasDraft ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100/90 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-200">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
            <span>Đang nhập dở</span>
          </span>
        ) : null}
      </button>
    </div>
  );
}
