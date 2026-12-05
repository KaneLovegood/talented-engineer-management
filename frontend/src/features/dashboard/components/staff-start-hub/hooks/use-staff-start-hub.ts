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
import { proposalQueueQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { openAiAssistant } from '@/features/ai-assistant/ai-assistant.store';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { markNotificationRead } from '@/features/notifications/api/notifications.api';
import { relativeTime } from '@/features/notifications/lib/notification-view-helpers';
import { useNotificationsStore } from '@/features/notifications/stores/notifications.store';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';
import { useSystemConfig } from '@/features/system-config/hooks/use-system-config';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';

import {
  formatClockTime,
  formatGreetingName,
  formatVietnameseDate,
  getTimeGreeting,
  type StartHubItem,
  summarizeActiveCycles,
} from '../lib/start-hub-catalog';
import { buildHighlightCards, type StartHubHighlightCard } from '../lib/start-hub-highlights';
import {
  buildStartHubResumeEntries,
  getSortedOtherOpenTabs,
  openStartHubTarget,
} from '../lib/start-hub-navigation';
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
} from '../lib/start-hub-search';
import { useStartHubLiveSearch } from './use-start-hub-live-search';
import { useStartHubShortcuts } from './use-start-hub-shortcuts';

export type CustomizeDrawerTab = 'appearance' | 'shortcuts';

export interface ShortcutBadge {
  count: number;
  tone: 'accent' | 'warn';
}

const EMPTY_ROLE_CODES: readonly string[] = [];
const EMPTY_SEARCH_CANDIDATES: SearchCandidate[] = [];

export function useStaffStartHub() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, canCreate, canUpdate } = useRbac();
  const { config: systemConfig } = useSystemConfig();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [customizeTab, setCustomizeTab] = useState<CustomizeDrawerTab | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const tabs = useWorkspaceTabsStore((state) => state.tabs);
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const drafts = useWorkspaceTabsStore((state) => state.drafts);

  const notifications = useNotificationsStore((state) => state.notifications);
  const unreadCount = useNotificationsStore((state) => state.unreadCount);
  const markReadInStore = useNotificationsStore((state) => state.markRead);

  const userId = user?.id ?? null;
  const roleCodes = user?.roleCodes ?? EMPTY_ROLE_CODES;
  const permissions = user?.permissions;

  const recentVisits = useSyncExternalStore(
    subscribeRecentVisits,
    () => getRecentVisitsSnapshot(userId),
    getServerRecentVisitsSnapshot,
  );

  const shortcuts = useStartHubShortcuts({
    userId,
    roleCodes,
    permissions,
    canCreate,
    canUpdate,
  });

  const activeCyclesQuery = useQuery({
    queryKey: ['staff-start-hub', 'active-cycles'],
    queryFn: () => listAdmissionCycles({ status: 'IN_PROGRESS' }),
    enabled: Boolean(userId) && shortcuts.canAccessCycles,
    staleTime: 60_000,
  });

  const proposalQueueQuery = useQuery(
    proposalQueueQueryOptions(Boolean(userId) && shortcuts.canAccessProposals),
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = new Date();
      setNow((prev) =>
        prev.getMinutes() === next.getMinutes() && prev.getHours() === next.getHours()
          ? prev
          : next,
      );
    }, 15_000);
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

  const otherOpenTabs = useMemo(
    () => getSortedOtherOpenTabs(tabs, activeTabId, drafts),
    [activeTabId, drafts, tabs],
  );

  const activeCycles = useMemo(() => activeCyclesQuery.data ?? [], [activeCyclesQuery.data]);
  const pendingProposalCount = proposalQueueQuery.data?.pendingActionCount ?? 0;
  const pendingProposalItems = useMemo(
    () => proposalQueueQuery.data?.items ?? [],
    [proposalQueueQuery.data?.items],
  );

  const shortcutBadges = useMemo<Record<string, ShortcutBadge>>(() => {
    const badges: Record<string, ShortcutBadge> = {};
    if (activeCycles.length > 0) {
      badges['admission-cycles'] = { count: activeCycles.length, tone: 'accent' };
    }
    if (pendingProposalCount > 0) {
      badges['final-results'] = { count: pendingProposalCount, tone: 'warn' };
    }
    return badges;
  }, [activeCycles.length, pendingProposalCount]);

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

  const hasSearchQuery = query.trim().length > 0;

  const allSearchCandidates = useMemo<SearchCandidate[]>(() => {
    if (!hasSearchQuery) {
      return EMPTY_SEARCH_CANDIDATES;
    }
    const nowMs = now.getTime();
    return [
      ...liveCandidates,
      ...mapItemsToSearchCandidates(
        [...shortcuts.permittedActions, ...shortcuts.permittedExtraActions],
        'create',
        'Tạo mới',
        'accent',
        'create',
        true,
      ),
      ...mapItemsToSearchCandidates(
        shortcuts.permittedModules,
        'module',
        'Mục quản lý',
        'neutral',
        'mod',
      ),
      ...mapItemsToSearchCandidates(
        shortcuts.permittedSearchOnlyItems,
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
    hasSearchQuery,
    liveCandidates,
    notifications,
    now,
    otherOpenTabs,
    permittedRecentVisits,
    shortcuts.permittedActions,
    shortcuts.permittedExtraActions,
    shortcuts.permittedModules,
    shortcuts.permittedSearchOnlyItems,
  ]);

  const searchEntries = useMemo(
    () =>
      hasSearchQuery
        ? rankSearchCandidates(allSearchCandidates, query, 10)
        : EMPTY_SEARCH_CANDIDATES,
    [allSearchCandidates, hasSearchQuery, query],
  );

  const resumeEntries = useMemo(
    () => buildStartHubResumeEntries(otherOpenTabs, permittedRecentVisits, now.getTime()),
    [now, otherOpenTabs, permittedRecentVisits],
  );

  const activeCyclesSummary = useMemo(
    () => summarizeActiveCycles(activeCycles, now),
    [activeCycles, now],
  );

  const latestUnreadNotification = useMemo(
    () => notifications.find((item) => !item.read) ?? null,
    [notifications],
  );

  const highlightCards = useMemo<StartHubHighlightCard[]>(
    () =>
      buildHighlightCards({
        activeCycles,
        activeCyclesSummary,
        pendingProposalCount,
        pendingProposalItems,
        resumeEntries,
        unreadCount,
        latestUnreadNotification,
        quickActions: shortcuts.permittedActions,
        prioritizeApprovals: shortcuts.isApproverLead,
      }),
    [
      activeCycles,
      activeCyclesSummary,
      latestUnreadNotification,
      pendingProposalCount,
      pendingProposalItems,
      resumeEntries,
      shortcuts.isApproverLead,
      shortcuts.permittedActions,
      unreadCount,
    ],
  );

  const openTarget = useCallback(
    (href: string, inNewTab: boolean, tabId?: string, actionId?: string) =>
      openStartHubTarget(router, href, inNewTab, tabId, actionId),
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

  const handleSelectModule = useCallback(
    (mod: StartHubItem, inNewTab: boolean) => openTarget(mod.href, inNewTab),
    [openTarget],
  );

  const handleSelectHighlight = useCallback(
    (card: StartHubHighlightCard, inNewTab: boolean) => {
      if (card.notificationId) {
        const matched = notifications.find((item) => item.id === card.notificationId);
        if (matched) {
          markNotificationVisited(matched);
        }
      }
      openTarget(card.href, inNewTab, card.tabId, card.actionId);
    },
    [markNotificationVisited, notifications, openTarget],
  );

  const canUseAi = systemConfig?.assistantConfig?.enabled !== false;
  const assistantName = systemConfig?.assistantConfig?.assistantName?.trim() || 'Trợ lý AI';

  const handleAskAi = useCallback(
    (promptText?: string) => {
      if (!canUseAi) {
        return;
      }
      const trimmed = (promptText ?? query).trim();
      if (trimmed) {
        openAiAssistant(trimmed, { autoSend: true });
      } else {
        openAiAssistant();
      }
    },
    [canUseAi, query],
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
        if (event.key === 'Enter' && query.trim() && canUseAi) {
          event.preventDefault();
          handleAskAi(query);
        }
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
    [canUseAi, handleAskAi, handleSelectSearchEntry, query, safeSelectedIndex, searchEntries],
  );

  return {
    userId,
    searchInputRef,
    query,
    selectedIndex: safeSelectedIndex,
    unreadCount,
    dateLabel: formatVietnameseDate(now),
    timeLabel: formatClockTime(now),
    greeting: getTimeGreeting(now),
    displayName: formatGreetingName(user?.name),
    activeCyclesSummary,
    quickActions: shortcuts.permittedActions,
    searchEntries,
    isSearchingRemote,
    shortcutModules: shortcuts.shortcutModules,
    pinnedShortcutIds: shortcuts.pinnedShortcutIds,
    isCustomShortcuts: shortcuts.isCustomShortcuts,
    maxShortcuts: shortcuts.maxShortcuts,
    shortcutBadges,
    allModules: shortcuts.permittedModules,
    highlightCards,
    canUseAi,
    assistantName,
    canAccessCalendar: shortcuts.canAccessCalendar,
    canAccessNotifications: shortcuts.canAccessNotifications,
    canAccessAppearance: shortcuts.canAccessAppearance,
    customizeTab,
    openCustomize: useCallback((tab: CustomizeDrawerTab) => setCustomizeTab(tab), []),
    closeCustomize: useCallback(() => setCustomizeTab(null), []),
    setSelectedIndex,
    handleQueryChange,
    handleSearchKeyDown,
    handleSelectSearchEntry,
    handleSelectQuickAction,
    handleSelectModule,
    handleSelectHighlight,
    handleTogglePinnedShortcut: shortcuts.handleTogglePinnedShortcut,
    handleResetShortcuts: shortcuts.handleResetShortcuts,
    handleAskAi,
  };
}
