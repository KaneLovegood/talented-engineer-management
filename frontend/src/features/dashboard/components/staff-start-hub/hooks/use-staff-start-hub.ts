'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { listAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import { clearCycleCreateDraft } from '@/features/admission-cycles/components/admission-cycle-create/hooks/use-cycle-create-draft';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { markNotificationRead } from '@/features/notifications/api/notifications.api';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { getWorkspaceIcon, hasActiveDraftForTab } from '@/features/workspace-tabs/lib/route-meta';
import { resolveStackedBackTab } from '@/features/workspace-tabs/lib/stacked-tab';
import { MAX_WORKSPACE_TABS } from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';

import {
  formatClockTime,
  formatGreetingName,
  formatVietnameseDate,
  getTimeGreeting,
  MODULE_ITEMS,
  normalizeSearchText,
  PREFERRED_DOCK_IDS,
  QUICK_ACTIONS,
  type StartHubItem,
  summarizeActiveCycles,
} from '../lib/start-hub-catalog';
import { resolveStaffNotificationHref } from '../lib/start-hub-notification-link';
import {
  formatRelativeVisitTime,
  getRecentVisitsSnapshot,
  getServerRecentVisitsSnapshot,
  subscribeRecentVisits,
} from '../lib/start-hub-recents';
import type { FeedFilter, ResumeEntry } from '../ui/start-hub-context-panels';
import type { SpotlightEntry, SpotlightScope } from '../ui/start-hub-spotlight';

const EMPTY_ROLE_CODES: readonly string[] = [];

export function useStaffStartHub() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, canCreate, canUpdate } = useRbac();

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SpotlightScope>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('all');
  const [now, setNow] = useState<Date>(() => new Date());
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const tabs = useWorkspaceTabsStore((state) => state.tabs);
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const drafts = useWorkspaceTabsStore((state) => state.drafts);

  const notifications = useNotificationsStore((state) => state.notifications);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const markReadInStore = useNotificationsStore((state) => state.markRead);

  const userId = user?.id ?? null;
  const recentVisits = useSyncExternalStore(
    subscribeRecentVisits,
    () => getRecentVisitsSnapshot(userId),
    getServerRecentVisitsSnapshot,
  );

  const roleCodes = user?.roleCodes ?? EMPTY_ROLE_CODES;
  const permissions = user?.permissions;

  const canAccessCycles = useMemo(
    () => canAccessDashboardPath(roleCodes, '/dashboard/admission-cycles', permissions),
    [permissions, roleCodes],
  );

  const activeCyclesQuery = useQuery({
    queryKey: ['staff-start-hub', 'active-cycles'],
    queryFn: () => listAdmissionCycles({ status: 'IN_PROGRESS' }),
    enabled: Boolean(userId) && canAccessCycles,
    staleTime: 60_000,
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const permittedActions = useMemo(
    () =>
      QUICK_ACTIONS.filter((item) => {
        const pathname = item.href.split('?')[0];
        if (!canAccessDashboardPath(roleCodes, pathname, permissions)) {
          return false;
        }
        if (item.requiredCreateResource && !canCreate(item.requiredCreateResource)) {
          return false;
        }
        if (item.requiredUpdateResource && !canUpdate(item.requiredUpdateResource)) {
          return false;
        }
        return true;
      }),
    [canCreate, canUpdate, permissions, roleCodes],
  );

  const permittedModules = useMemo(
    () =>
      MODULE_ITEMS.filter((item) => {
        const pathname = item.href.split('?')[0];
        return canAccessDashboardPath(roleCodes, pathname, permissions);
      }),
    [permissions, roleCodes],
  );

  const dockModules = useMemo<StartHubItem[]>(() => {
    const byId = new Map(permittedModules.map((item) => [item.id, item]));
    const picked: StartHubItem[] = [];
    for (const id of PREFERRED_DOCK_IDS) {
      const found = byId.get(id);
      if (found) {
        picked.push(found);
      }
    }
    if (picked.length < 6) {
      const pickedIds = new Set(picked.map((item) => item.id));
      for (const item of permittedModules) {
        if (!pickedIds.has(item.id) && picked.length < 6) {
          picked.push(item);
        }
      }
    }
    return picked;
  }, [permittedModules]);

  const otherOpenTabs = useMemo(() => {
    const stackedBackTab = resolveStackedBackTab(tabs, activeTabId, drafts);
    const filtered = tabs.filter((tab) => tab.id !== activeTabId && tab.href !== '/dashboard');

    return [...filtered].sort((a, b) => {
      const aDraft = hasActiveDraftForTab(a, drafts) ? 1 : 0;
      const bDraft = hasActiveDraftForTab(b, drafts) ? 1 : 0;
      if (aDraft !== bDraft) {
        return bDraft - aDraft;
      }
      const aBack = stackedBackTab?.id === a.id ? 1 : 0;
      const bBack = stackedBackTab?.id === b.id ? 1 : 0;
      return bBack - aBack;
    });
  }, [activeTabId, drafts, tabs]);

  const spotlightEntries = useMemo<SpotlightEntry[]>(() => {
    const tabEntries: SpotlightEntry[] = otherOpenTabs.map((tab) => {
      const isDraft = hasActiveDraftForTab(tab, drafts);
      const title = tab.customTitle ?? tab.title;
      return {
        id: `tab:${tab.id}`,
        kind: 'tab',
        title,
        subtitle: isDraft
          ? 'Tab đang mở · Bản nháp chưa lưu'
          : 'Tab đang mở · Chuyển nhanh không mở trùng',
        tag: isDraft ? 'Đang nhập dở' : 'Tab mở',
        isDraft,
        href: tab.href,
        tabId: tab.id,
        icon: getWorkspaceIcon(tab.iconKey),
        keywords: `${title} ${tab.href} tab dang mo nhap`,
      };
    });

    const createEntries: SpotlightEntry[] = permittedActions.map((action) => ({
      id: `create:${action.id}`,
      kind: 'create',
      title: action.title,
      subtitle: action.description,
      tag: 'Tạo mới',
      href: action.href,
      actionId: action.id,
      icon: action.icon,
      keywords: `${action.title} ${action.description} ${action.keywords}`,
    }));

    const moduleEntries: SpotlightEntry[] = permittedModules.map((mod) => ({
      id: `mod:${mod.id}`,
      kind: 'module',
      title: mod.title,
      subtitle: mod.description,
      tag: 'Phân hệ',
      href: mod.href,
      icon: mod.icon,
      keywords: `${mod.title} ${mod.description} ${mod.keywords}`,
    }));

    const normalizedQuery = normalizeSearchText(query);
    let pool: SpotlightEntry[];

    if (scope === 'create') {
      pool = createEntries;
    } else if (scope === 'tabs') {
      pool = tabEntries;
    } else if (normalizedQuery) {
      pool = [...tabEntries, ...createEntries, ...moduleEntries];
    } else {
      const prioritized: SpotlightEntry[] = [];
      if (tabEntries[0]) {
        prioritized.push(tabEntries[0]);
      }
      for (const entry of createEntries) {
        if (prioritized.length < 3) {
          prioritized.push(entry);
        }
      }
      for (const entry of moduleEntries) {
        if (prioritized.length < 3) {
          prioritized.push(entry);
        }
      }
      pool = prioritized;
    }

    if (!normalizedQuery) {
      return pool.slice(0, scope === 'all' ? 3 : 5);
    }

    return pool
      .filter((entry) => normalizeSearchText(entry.keywords).includes(normalizedQuery))
      .slice(0, 6);
  }, [drafts, otherOpenTabs, permittedActions, permittedModules, query, scope]);

  const { resumeEntries, isFreshSession } = useMemo<{
    resumeEntries: ResumeEntry[];
    isFreshSession: boolean;
  }>(() => {
    const items: ResumeEntry[] = [];
    const seenHrefs = new Set<string>();
    const nowMs = now.getTime();

    for (const tab of otherOpenTabs) {
      if (items.length >= 3) {
        break;
      }
      const isDraft = hasActiveDraftForTab(tab, drafts);
      const title = tab.customTitle ?? tab.title;
      seenHrefs.add(tab.href);
      items.push({
        id: `resume-tab:${tab.id}`,
        title,
        subtitle: isDraft ? 'Tab đang mở · Dữ liệu chưa lưu' : 'Tab trước đó · Bấm để quay lại',
        badge: isDraft ? 'Đang nhập dở' : 'Tab mở',
        variant: isDraft ? 'draft' : 'open-tab',
        href: tab.href,
        tabId: tab.id,
        icon: getWorkspaceIcon(tab.iconKey),
      });
    }

    for (const visit of recentVisits) {
      if (items.length >= 3) {
        break;
      }
      const pathname = visit.href.split('?')[0];
      if (seenHrefs.has(visit.href) || !canAccessDashboardPath(roleCodes, pathname, permissions)) {
        continue;
      }
      seenHrefs.add(visit.href);
      items.push({
        id: `resume-recent:${visit.href}`,
        title: visit.title,
        subtitle: formatRelativeVisitTime(visit.visitedAt, nowMs),
        badge: 'Gần đây',
        variant: 'recent',
        href: visit.href,
        icon: getWorkspaceIcon(visit.iconKey),
      });
    }

    if (items.length > 0) {
      return { resumeEntries: items, isFreshSession: false };
    }

    const fallback: ResumeEntry[] = [];
    for (const action of permittedActions.slice(0, 1)) {
      fallback.push({
        id: `suggest:${action.id}`,
        title: action.title,
        subtitle: action.description,
        badge: 'Khởi tạo',
        variant: 'suggested',
        href: action.href,
        actionId: action.id,
        icon: action.icon,
      });
    }
    for (const mod of dockModules) {
      if (fallback.length >= 3) {
        break;
      }
      fallback.push({
        id: `suggest-mod:${mod.id}`,
        title: mod.title,
        subtitle: mod.description,
        badge: 'Lối tắt',
        variant: 'suggested',
        href: mod.href,
        icon: mod.icon,
      });
    }

    return { resumeEntries: fallback, isFreshSession: true };
  }, [
    dockModules,
    drafts,
    now,
    otherOpenTabs,
    permissions,
    permittedActions,
    recentVisits,
    roleCodes,
  ]);

  const feedItems = useMemo(() => {
    const source =
      feedFilter === 'unread' ? notifications.filter((item) => !item.read) : notifications;
    return source.slice(0, 3);
  }, [feedFilter, notifications]);

  const activeCyclesSummary = useMemo(
    () => summarizeActiveCycles(activeCyclesQuery.data ?? [], now),
    [activeCyclesQuery.data, now],
  );

  const openHref = useCallback(
    (href: string, inNewTab: boolean, actionId?: string) => {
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
    },
    [router],
  );

  const jumpToExistingTab = useCallback(
    (tabId: string) => {
      const targetHref = useWorkspaceTabsStore.getState().activateTab(tabId);
      if (targetHref) {
        router.push(targetHref);
      }
    },
    [router],
  );

  const handleSelectSpotlight = useCallback(
    (entry: SpotlightEntry, inNewTab: boolean) => {
      if (entry.tabId && !inNewTab) {
        jumpToExistingTab(entry.tabId);
        return;
      }
      openHref(entry.href, inNewTab, entry.actionId);
    },
    [jumpToExistingTab, openHref],
  );

  const handleSelectResume = useCallback(
    (entry: ResumeEntry, inNewTab: boolean) => {
      if (entry.tabId && !inNewTab) {
        jumpToExistingTab(entry.tabId);
        return;
      }
      openHref(entry.href, inNewTab, entry.actionId);
    },
    [jumpToExistingTab, openHref],
  );

  const handleSelectNotification = useCallback(
    (notif: NotificationResponse, inNewTab: boolean) => {
      if (!notif.read) {
        markReadInStore(notif.id);
        void markNotificationRead(notif.id)
          .then(() => {
            void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
            void queryClient.invalidateQueries({ queryKey: ['notifications'] });
          })
          .catch(() => {
            // Silently ignore; SSE or polling will resync.
          });
      }
      openHref(resolveStaffNotificationHref(notif), inNewTab);
    },
    [markReadInStore, openHref, queryClient],
  );

  const safeSelectedIndex = Math.min(selectedIndex, Math.max(0, spotlightEntries.length - 1));

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    setSelectedIndex(0);
  }, []);

  const handleScopeChange = useCallback((nextScope: SpotlightScope) => {
    setScope(nextScope);
    setSelectedIndex(0);
  }, []);

  const handleSpotlightKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'ArrowDown' && spotlightEntries.length > 0) {
        event.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % spotlightEntries.length);
      } else if (event.key === 'ArrowUp' && spotlightEntries.length > 0) {
        event.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + spotlightEntries.length) % spotlightEntries.length);
      } else if (event.key === 'Enter' && spotlightEntries[safeSelectedIndex]) {
        event.preventDefault();
        handleSelectSpotlight(spotlightEntries[safeSelectedIndex], event.ctrlKey || event.metaKey);
      } else if (event.key === 'Escape' && query) {
        event.preventDefault();
        setQuery('');
        setSelectedIndex(0);
      }
    },
    [handleSelectSpotlight, query, safeSelectedIndex, spotlightEntries],
  );

  return {
    searchInputRef,
    query,
    scope,
    selectedIndex: safeSelectedIndex,
    feedFilter,
    unreadCount,
    dateLabel: formatVietnameseDate(now),
    timeLabel: formatClockTime(now),
    greeting: getTimeGreeting(now),
    displayName: formatGreetingName(user?.name),
    activeCyclesSummary,
    openTabCount: otherOpenTabs.length,
    createActionCount: permittedActions.length,
    spotlightEntries,
    resumeEntries,
    isFreshSession,
    feedItems,
    dockModules,
    allModules: permittedModules,
    setSelectedIndex,
    setFeedFilter,
    handleQueryChange,
    handleScopeChange,
    handleSpotlightKeyDown,
    handleSelectSpotlight,
    handleSelectResume,
    handleSelectNotification,
  };
}
