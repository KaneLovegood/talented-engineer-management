'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { recordRecentVisit } from '@/features/dashboard/components/staff-start-hub/lib/start-hub-recents';
import { notification } from '@/lib/notification';

import { syncCurrentWindowHrefToActiveTab } from '../lib/sync-route-query';
import { MAX_WORKSPACE_TABS } from '../types';
import { useWorkspaceTabsStore } from '../workspace-tabs.store';

interface WorkspaceTabsControllerProps {
  userId: string;
}

const ENTRYPOINT_PATHS = new Set(['/dashboard']);

export function WorkspaceTabsController({ userId }: WorkspaceTabsControllerProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const search = searchParams.toString();
  const currentHref = search ? `${pathname}?${search}` : pathname;
  const lastSyncedHrefRef = useRef<string | null>(null);
  const hydratedUserRef = useRef<string | null>(null);
  const isPopStateRef = useRef(false);

  useEffect(() => {
    const handlePopState = () => {
      isPopStateRef.current = true;
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!userId) {
      return;
    }

    const store = useWorkspaceTabsStore.getState();
    const isInitialUserHydration = hydratedUserRef.current !== userId || !store.isHydrated;

    if (isInitialUserHydration) {
      hydratedUserRef.current = userId;
      store.hydrateForUser(userId, currentHref);
      const { tabs, activeTabId } = useWorkspaceTabsStore.getState();
      const restoredActiveTab = tabs.find((tab) => tab.id === activeTabId);

      if (
        restoredActiveTab &&
        restoredActiveTab.href !== currentHref &&
        ENTRYPOINT_PATHS.has(pathname) &&
        !search
      ) {
        lastSyncedHrefRef.current = restoredActiveTab.href;
        router.replace(restoredActiveTab.href);
        return;
      }

      if (restoredActiveTab && restoredActiveTab.href !== currentHref) {
        useWorkspaceTabsStore.getState().syncActiveTabRoute(currentHref);
      }
      recordRecentVisit(userId, currentHref);
      lastSyncedHrefRef.current = currentHref;
      return;
    }

    if (lastSyncedHrefRef.current !== currentHref) {
      lastSyncedHrefRef.current = currentHref;
      const wasPopState = isPopStateRef.current;
      isPopStateRef.current = false;

      if (wasPopState) {
        const activeTab = store.tabs.find((tab) => tab.id === store.activeTabId);
        const openerTab = activeTab?.openerTabId
          ? store.tabs.find((tab) => tab.id === activeTab.openerTabId)
          : undefined;
        if (openerTab && openerTab.href === currentHref) {
          store.activateTab(openerTab.id);
          recordRecentVisit(userId, currentHref);
          return;
        }
      }

      store.syncActiveTabRoute(currentHref);
      recordRecentVisit(userId, currentHref);
    }
  }, [currentHref, pathname, router, search, userId]);

  useEffect(() => {
    function handleOpenInWorkspaceTab(event: MouseEvent) {
      const isModifierLeftClick =
        event.type === 'click' && (event.ctrlKey || event.metaKey) && event.button === 0;
      const isMiddleClick = event.type === 'auxclick' && event.button === 1;

      if (!isModifierLeftClick && !isMiddleClick) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) {
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }

      if (
        parsedUrl.origin !== window.location.origin ||
        !parsedUrl.pathname.startsWith('/dashboard')
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const targetHref = `${parsedUrl.pathname}${parsedUrl.search}`;
      const { tabs, activeTabId, openNewTab } = useWorkspaceTabsStore.getState();

      if (tabs.length >= MAX_WORKSPACE_TABS) {
        notification.warning(`Đã đạt tối đa ${MAX_WORKSPACE_TABS} tab đang mở.`);
        return;
      }

      syncCurrentWindowHrefToActiveTab();
      const created = openNewTab(targetHref, {
        activate: true,
        openerTabId: activeTabId || null,
        insertAfterActive: true,
      });

      if (created) {
        router.push(targetHref);
      }
    }

    document.addEventListener('click', handleOpenInWorkspaceTab, true);
    document.addEventListener('auxclick', handleOpenInWorkspaceTab, true);

    return () => {
      document.removeEventListener('click', handleOpenInWorkspaceTab, true);
      document.removeEventListener('auxclick', handleOpenInWorkspaceTab, true);
    };
  }, [router]);

  return null;
}
