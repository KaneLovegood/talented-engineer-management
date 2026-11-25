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
import { relativeTime } from '@/features/notifications/lib/notification-view-helpers';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import {
  hasActiveDraftForTab,
  resolveWorkspaceRouteMeta,
} from '@/features/workspace-tabs/lib/route-meta';
import { resolveStackedBackTab } from '@/features/workspace-tabs/lib/stacked-tab';
import { MAX_WORKSPACE_TABS } from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';

import {
  EXTRA_SEARCH_ACTIONS,
  filterPermittedStartHubItems,
  formatClockTime,
  formatGreetingName,
  formatVietnameseDate,
  getTimeGreeting,
  MODULE_ITEMS,
  QUICK_ACTIONS,
  SEARCH_ONLY_ITEMS,
  selectDockModules,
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
import {
  buildActivitySearchCandidates,
  mapItemsToSearchCandidates,
  rankSearchCandidates,
  type SearchCandidate,
  type SearchTagTone,
} from '../lib/start-hub-search';
import { useStartHubLiveSearch } from './use-start-hub-live-search';

export type StartHubTab = 'recent' | 'modules' | 'notifications';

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

const EMPTY_ROLE_CODES: readonly string[] = [];

export function useStaffStartHub() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, canCreate, canUpdate } = useRbac();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<StartHubTab>('recent');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [modulesExpanded, setModulesExpanded] = useState(false);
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
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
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

  const { permittedActions, permittedExtraActions, permittedModules, permittedSearchOnlyItems } =
    useMemo(() => {
      const canAccess = (p: string) => canAccessDashboardPath(roleCodes, p, permissions);
      return {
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
        permittedModules: filterPermittedStartHubItems(
          MODULE_ITEMS,
          canAccess,
          canCreate,
          canUpdate,
        ),
        permittedSearchOnlyItems: filterPermittedStartHubItems(
          SEARCH_ONLY_ITEMS,
          canAccess,
          canCreate,
          canUpdate,
        ),
      };
    }, [canCreate, canUpdate, permissions, roleCodes]);

  const dockModules = useMemo(() => selectDockModules(permittedModules), [permittedModules]);

  const otherOpenTabs = useMemo(() => {
    const stackedBackTab = resolveStackedBackTab(tabs, activeTabId, drafts);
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
  }, [activeTabId, drafts, tabs]);

  const activeCycles = useMemo(() => activeCyclesQuery.data ?? [], [activeCyclesQuery.data]);
  const { liveCandidates, isSearchingRemote } = useStartHubLiveSearch({
    query,
    userId,
    roleCodes,
    permissions,
    activeCycles,
  });

  const permittedRecentVisits = useMemo(
    () =>
      recentVisits.filter((visit) =>
        canAccessDashboardPath(roleCodes, visit.href.split('?')[0], permissions),
      ),
    [permissions, recentVisits, roleCodes],
  );

  const allSearchCandidates = useMemo<SearchCandidate[]>(() => {
    const nowMs = now.getTime();
    return [
      ...liveCandidates,
      ...mapItemsToSearchCandidates(
        [...permittedActions, ...permittedExtraActions],
        'create',
        'Tạo mới',
        'accent',
        'create',
        true,
      ),
      ...mapItemsToSearchCandidates(permittedModules, 'module', 'Mục quản lý', 'neutral', 'mod'),
      ...mapItemsToSearchCandidates(
        permittedSearchOnlyItems,
        'utility',
        'Cài đặt',
        'neutral',
        'util',
      ),
      ...buildActivitySearchCandidates({
        tabs: otherOpenTabs,
        recents: permittedRecentVisits.map((visit) => ({
          href: visit.href,
          title: visit.title,
          subtitle: formatRelativeVisitTime(visit.visitedAt, nowMs),
        })),
        notifications: notifications.slice(0, 12).map((notif) => ({
          id: notif.id,
          title: notif.title,
          subtitle: relativeTime(notif.createdAt),
          href: resolveStaffNotificationHref(notif),
          read: notif.read,
          message: notif.message,
        })),
      }),
    ];
  }, [
    liveCandidates,
    notifications,
    now,
    otherOpenTabs,
    permittedActions,
    permittedExtraActions,
    permittedModules,
    permittedRecentVisits,
    permittedSearchOnlyItems,
  ]);

  const searchEntries = useMemo(
    () => rankSearchCandidates(allSearchCandidates, query, 10),
    [allSearchCandidates, query],
  );

  const resumeEntries = useMemo<StartHubResumeItem[]>(() => {
    const nowMs = now.getTime();
    const items: StartHubResumeItem[] = otherOpenTabs.slice(0, 4).map((tab) => ({
      id: `resume-tab:${tab.id}`,
      title: tab.title,
      subtitle: tab.isDraft ? 'Đang mở ở tab khác' : 'Quay lại trang đang mở',
      badge: tab.isDraft ? 'Chưa lưu' : 'Đang mở',
      badgeTone: tab.isDraft ? 'warn' : 'accent',
      href: tab.href,
      tabId: tab.id,
    }));

    const seenHrefs = new Set(items.map((item) => item.href));
    for (const visit of permittedRecentVisits) {
      if (items.length >= 4) {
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

    if (items.length > 0) {
      return items;
    }

    const suggestedActions: StartHubResumeItem[] = permittedActions.slice(0, 1).map((action) => ({
      id: `suggest:${action.id}`,
      title: action.title,
      subtitle: action.description,
      badge: 'Gợi ý',
      badgeTone: 'accent',
      href: action.href,
      actionId: action.id,
    }));
    const suggestedModules: StartHubResumeItem[] = dockModules
      .slice(0, Math.max(0, 4 - suggestedActions.length))
      .map((mod) => ({
        id: `suggest-mod:${mod.id}`,
        title: mod.title,
        subtitle: mod.description,
        badge: 'Gợi ý',
        badgeTone: 'neutral',
        href: mod.href,
      }));
    return [...suggestedActions, ...suggestedModules];
  }, [dockModules, now, otherOpenTabs, permittedActions, permittedRecentVisits]);

  const feedItems = useMemo(() => {
    const source = unreadOnly ? notifications.filter((item) => !item.read) : notifications;
    return source.slice(0, 4);
  }, [notifications, unreadOnly]);

  const activeCyclesSummary = useMemo(
    () => summarizeActiveCycles(activeCycles, now),
    [activeCycles, now],
  );

  const openTarget = useCallback(
    (href: string, inNewTab: boolean, tabId?: string, actionId?: string) => {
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
    },
    [router],
  );

  const markNotificationVisited = useCallback(
    (notif: NotificationResponse) => {
      if (notif.read) {
        return;
      }
      markReadInStore(notif.id);
      void markNotificationRead(notif.id)
        .then(() => {
          void queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
          void queryClient.invalidateQueries({ queryKey: ['notifications'] });
        })
        .catch(() => {});
    },
    [markReadInStore, queryClient],
  );

  const handleSelectSearchEntry = useCallback(
    (entry: SearchCandidate, inNewTab: boolean) => {
      if (entry.notificationId) {
        const matched = notifications.find((item) => item.id === entry.notificationId);
        if (matched) {
          markNotificationVisited(matched);
        }
      }
      openTarget(entry.href, inNewTab, entry.tabId, entry.actionId);
    },
    [markNotificationVisited, notifications, openTarget],
  );

  const handleSelectQuickAction = useCallback(
    (action: StartHubItem, inNewTab: boolean) =>
      openTarget(action.href, inNewTab, undefined, action.id),
    [openTarget],
  );

  const handleSelectResume = useCallback(
    (entry: StartHubResumeItem, inNewTab: boolean) =>
      openTarget(entry.href, inNewTab, entry.tabId, entry.actionId),
    [openTarget],
  );

  const handleSelectNotification = useCallback(
    (notif: NotificationResponse, inNewTab: boolean) => {
      markNotificationVisited(notif);
      openTarget(resolveStaffNotificationHref(notif), inNewTab);
    },
    [markNotificationVisited, openTarget],
  );

  const safeSelectedIndex = Math.min(selectedIndex, Math.max(0, searchEntries.length - 1));

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    setSelectedIndex(0);
  }, []);

  const handleSearchKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape' && query) {
        event.preventDefault();
        setQuery('');
        setSelectedIndex(0);
        return;
      }
      if (searchEntries.length === 0) {
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % searchEntries.length);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + searchEntries.length) % searchEntries.length);
      } else if (event.key === 'Home') {
        event.preventDefault();
        setSelectedIndex(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        setSelectedIndex(searchEntries.length - 1);
      } else if (event.key === 'Enter' && searchEntries[safeSelectedIndex]) {
        event.preventDefault();
        handleSelectSearchEntry(searchEntries[safeSelectedIndex], event.ctrlKey || event.metaKey);
      }
    },
    [handleSelectSearchEntry, query, safeSelectedIndex, searchEntries],
  );

  return {
    searchInputRef,
    query,
    selectedIndex: safeSelectedIndex,
    activeTab,
    unreadOnly,
    modulesExpanded,
    unreadCount,
    hasAnyNotifications: notifications.length > 0,
    dateLabel: formatVietnameseDate(now),
    timeLabel: formatClockTime(now),
    greeting: getTimeGreeting(now),
    displayName: formatGreetingName(user?.name),
    activeCyclesSummary,
    quickActions: permittedActions,
    searchEntries,
    isSearchingRemote,
    resumeEntries,
    feedItems,
    dockModules,
    allModules: permittedModules,
    setActiveTab,
    setSelectedIndex,
    handleQueryChange,
    handleSearchKeyDown,
    handleSelectSearchEntry,
    handleSelectQuickAction,
    handleSelectResume,
    handleSelectNotification,
    handleToggleUnreadOnly: useCallback(() => setUnreadOnly((prev) => !prev), []),
    handleToggleModulesExpanded: useCallback(() => setModulesExpanded((prev) => !prev), []),
  };
}
