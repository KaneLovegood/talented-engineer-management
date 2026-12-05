import { clearCycleCreateDraft } from '@/features/admission-cycles/components/admission-cycle-create/hooks/use-cycle-create-draft';
import {
  hasActiveDraftForTab,
  resolveWorkspaceRouteMeta,
} from '@/features/workspace-tabs/lib/route-meta';
import { resolveStackedBackTab } from '@/features/workspace-tabs/lib/stacked-tab';
import {
  MAX_WORKSPACE_TABS,
  type WorkspacePersistedState,
  type WorkspaceTab,
} from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';

import { formatRelativeVisitTime, type RecentVisit } from './start-hub-recents';
import type { SearchTagTone } from './start-hub-search';

export interface StartHubOpenTabSummary {
  id: string;
  title: string;
  href: string;
  isDraft: boolean;
}

export interface StartHubResumeItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  badgeTone: SearchTagTone;
  href: string;
  tabId?: string;
  actionId?: string;
}

export function getSortedOtherOpenTabs(
  tabs: readonly WorkspaceTab[],
  activeTabId: string,
  drafts: WorkspacePersistedState['drafts'],
): StartHubOpenTabSummary[] {
  const stackedBackTab = resolveStackedBackTab([...tabs], activeTabId, drafts);
  return tabs
    .filter((tab) => tab.id !== activeTabId && tab.href !== '/dashboard')
    .sort((a, b) => {
      const aDraft = hasActiveDraftForTab(a, drafts) ? 1 : 0;
      const bDraft = hasActiveDraftForTab(b, drafts) ? 1 : 0;
      if (aDraft !== bDraft) {
        return bDraft - aDraft;
      }
      return (stackedBackTab?.id === b.id ? 1 : 0) - (stackedBackTab?.id === a.id ? 1 : 0);
    })
    .map((tab) => ({
      id: tab.id,
      title: tab.customTitle ?? tab.title,
      href: tab.href,
      isDraft: hasActiveDraftForTab(tab, drafts),
    }));
}

export function buildStartHubResumeEntries(
  otherOpenTabs: readonly StartHubOpenTabSummary[],
  recentVisits: readonly RecentVisit[],
  nowMs: number,
  limit = 4,
): StartHubResumeItem[] {
  const items: StartHubResumeItem[] = otherOpenTabs.slice(0, limit).map((tab) => ({
    id: `resume-tab:${tab.id}`,
    title: tab.title,
    subtitle: tab.isDraft ? 'Đang mở ở tab khác' : 'Quay lại trang đang mở',
    badge: tab.isDraft ? 'Chưa lưu' : 'Đang mở',
    badgeTone: tab.isDraft ? 'warn' : 'accent',
    href: tab.href,
    tabId: tab.id,
  }));

  const seenHrefs = new Set(items.map((item) => item.href));
  for (const visit of recentVisits) {
    if (items.length >= limit) {
      break;
    }
    if (seenHrefs.has(visit.href)) {
      continue;
    }
    seenHrefs.add(visit.href);
    const routeTitle = resolveWorkspaceRouteMeta(visit.href).title;
    items.push({
      id: `resume-recent:${visit.href}`,
      title: visit.title,
      subtitle: routeTitle !== visit.title ? routeTitle : 'Đã mở gần đây',
      badge: formatRelativeVisitTime(visit.visitedAt, nowMs),
      badgeTone: 'neutral',
      href: visit.href,
    });
  }
  return items;
}

export interface StartHubRouter {
  push: (href: string) => void;
}

export function openStartHubTarget(
  router: StartHubRouter,
  href: string,
  inNewTab: boolean,
  tabId?: string,
  actionId?: string,
): void {
  if (tabId && !inNewTab) {
    const targetHref = useWorkspaceTabsStore.getState().activateTab(tabId);
    if (targetHref) {
      router.push(targetHref);
    }
    return;
  }
  if (actionId === 'create-cycle') {
    clearCycleCreateDraft();
  }
  if (!inNewTab) {
    router.push(href);
    return;
  }
  const {
    tabs: currentTabs,
    activeTabId: currentActiveId,
    openNewTab,
  } = useWorkspaceTabsStore.getState();
  if (currentTabs.length >= MAX_WORKSPACE_TABS) {
    notification.warning(`Đã đạt tối đa ${MAX_WORKSPACE_TABS} tab đang mở.`);
    return;
  }
  const created = openNewTab(href, {
    activate: true,
    openerTabId: currentActiveId || null,
    insertAfterActive: true,
  });
  if (created) {
    router.push(href);
  }
}
