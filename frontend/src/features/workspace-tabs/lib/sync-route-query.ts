'use client';

import { useWorkspaceTabsStore } from '../workspace-tabs.store';

/**
 * Replaces the browser URL without triggering a Next.js navigation reload
 * AND immediately synchronizes the active workspace tab's stored `href`
 * so switching away to another workspace tab and returning preserves the stage.
 */
export function replaceWorkspaceUrl(nextRelativeUrl: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.history.replaceState(null, '', nextRelativeUrl);
  useWorkspaceTabsStore.getState().syncActiveTabRoute(nextRelativeUrl);
}

/**
 * Snapshots the current `window.location` (pathname + search) into the active
 * workspace tab right before switching to or opening another tab.
 */
export function syncCurrentWindowHrefToActiveTab(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const currentHref = `${window.location.pathname}${window.location.search}`;
  useWorkspaceTabsStore.getState().syncActiveTabRoute(currentHref);
}

/**
 * Updates a single URL query parameter in-place and syncs it to the active
 * workspace tab. Deletes the parameter when `value` is empty or matches `defaultValue`.
 */
export function syncWorkspaceQueryParam(
  key: string,
  value: string | null | undefined,
  defaultValue?: string,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  const url = new URL(window.location.href);
  const current = url.searchParams.get(key);
  const shouldDelete = !value || (defaultValue !== undefined && value === defaultValue);

  if (shouldDelete) {
    if (!url.searchParams.has(key)) {
      return;
    }
    url.searchParams.delete(key);
  } else {
    if (current === value) {
      return;
    }
    url.searchParams.set(key, value);
  }

  replaceWorkspaceUrl(`${url.pathname}${url.search}`);
}
