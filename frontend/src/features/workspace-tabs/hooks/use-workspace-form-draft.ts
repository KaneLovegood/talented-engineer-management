'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { notification } from '@/lib/notification';

import { resolveFormKeyFromHref } from '../lib/route-meta';
import { MAX_WORKSPACE_TABS, type WorkspaceFormKey } from '../types';
import { useWorkspaceTabsStore } from '../workspace-tabs.store';

interface UseWorkspaceFormDraftOptions<T> {
  formKey: WorkspaceFormKey;
  value: T;
  isDirty: boolean;
  onRestore: (draft: T) => void;
  enabled?: boolean;
}

const DRAFT_SAVE_DEBOUNCE_MS = 300;

/**
 * Persists unsaved create-form state per workspace tab in the active browser session
 * and restores it once when the user switches back to that tab.
 */
export function useWorkspaceFormDraft<T>({
  formKey,
  value,
  isDirty,
  onRestore,
  enabled = true,
}: UseWorkspaceFormDraftOptions<T>): {
  clearDraft: () => void;
  activeTabId: string;
  restoredFromDraft: boolean;
} {
  const activeTabId = useWorkspaceTabsStore((state) => state.activeTabId);
  const activeTabHref = useWorkspaceTabsStore(
    (state) => state.tabs.find((tab) => tab.id === state.activeTabId)?.href ?? '',
  );
  const isHydrated = useWorkspaceTabsStore((state) => state.isHydrated);
  const setFormDraft = useWorkspaceTabsStore((state) => state.setFormDraft);
  const clearFormDraft = useWorkspaceTabsStore((state) => state.clearFormDraft);

  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const ownerTabIdRef = useRef('');
  const restoredTabKeyRef = useRef<string | null>(null);
  const skipNextSaveRef = useRef(false);
  const hasPendingSaveRef = useRef(false);
  const suppressedFlushRef = useRef(false);
  const onRestoreRef = useRef(onRestore);
  const latestValueRef = useRef(value);
  const latestMetaRef = useRef({ enabled, isDirty, serializedValue: '' });

  const serializedValue = JSON.stringify(value);

  useEffect(() => {
    onRestoreRef.current = onRestore;
  }, [onRestore]);

  useEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  useEffect(() => {
    if (!enabled || !isHydrated || !activeTabId) {
      return;
    }
    // Avoid re-binding to a newly activated tab that does not own this form (e.g. a child tab
    // opened from this form while Next.js is still unmounting the parent route).
    if (
      ownerTabIdRef.current &&
      ownerTabIdRef.current !== activeTabId &&
      resolveFormKeyFromHref(activeTabHref) !== formKey
    ) {
      return;
    }
    ownerTabIdRef.current = activeTabId;

    const tabKey = `${activeTabId}:${formKey}`;
    if (restoredTabKeyRef.current === tabKey) {
      return;
    }
    restoredTabKeyRef.current = tabKey;

    const saved = useWorkspaceTabsStore.getState().drafts[activeTabId]?.[formKey] as T | undefined;
    if (saved !== undefined) {
      skipNextSaveRef.current = true;
      onRestoreRef.current(saved);
      setRestoredFromDraft(true);
    }
  }, [activeTabHref, activeTabId, enabled, formKey, isHydrated]);

  useEffect(() => {
    latestMetaRef.current = { enabled, isDirty, serializedValue };
    if (!enabled || !isHydrated || !activeTabId) {
      return;
    }
    const targetTabId = ownerTabIdRef.current;
    if (!targetTabId || targetTabId !== activeTabId) {
      return;
    }
    const tabKey = `${targetTabId}:${formKey}`;
    if (restoredTabKeyRef.current !== tabKey) {
      return;
    }
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    suppressedFlushRef.current = false;
    hasPendingSaveRef.current = true;

    const timer = window.setTimeout(() => {
      hasPendingSaveRef.current = false;
      const latest = latestMetaRef.current;
      if (!latest.enabled || suppressedFlushRef.current) {
        return;
      }
      if (latest.isDirty) {
        try {
          const parsed = JSON.parse(latest.serializedValue) as T;
          setFormDraft(targetTabId, formKey, parsed);
        } catch {
          setFormDraft(targetTabId, formKey, latestValueRef.current);
        }
      } else {
        clearFormDraft(targetTabId, formKey);
      }
    }, DRAFT_SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    activeTabId,
    clearFormDraft,
    enabled,
    formKey,
    isDirty,
    isHydrated,
    serializedValue,
    setFormDraft,
  ]);

  // Synchronously flush any pending debounced draft to the owning tab when switching away
  // (e.g. clicking a child-tab link such as "Cấu hình") or unmounting the form.
  useEffect(() => {
    const capturedOwnerTabId = ownerTabIdRef.current;
    return () => {
      const flushTabId =
        ownerTabIdRef.current.length > 0 ? ownerTabIdRef.current : capturedOwnerTabId;
      if (!flushTabId || !hasPendingSaveRef.current || suppressedFlushRef.current) {
        return;
      }
      const latest = latestMetaRef.current;
      if (!latest.enabled) {
        return;
      }
      hasPendingSaveRef.current = false;
      if (latest.isDirty) {
        try {
          const parsed = JSON.parse(latest.serializedValue) as T;
          setFormDraft(flushTabId, formKey, parsed);
        } catch {
          setFormDraft(flushTabId, formKey, latestValueRef.current);
        }
      } else {
        clearFormDraft(flushTabId, formKey);
      }
    };
  }, [activeTabId, clearFormDraft, formKey, setFormDraft]);

  const clearDraft = useCallback(() => {
    suppressedFlushRef.current = true;
    hasPendingSaveRef.current = false;
    const targetTabId = ownerTabIdRef.current.length > 0 ? ownerTabIdRef.current : activeTabId;
    if (targetTabId) {
      clearFormDraft(targetTabId, formKey);
    }
  }, [activeTabId, clearFormDraft, formKey]);

  return { clearDraft, activeTabId, restoredFromDraft };
}

/** Opens a child route in a new workspace tab right after the active tab when capacity allows. */
export function useOpenChildWorkspaceTab(): (href: string) => void {
  const router = useRouter();

  return useCallback(
    (href: string) => {
      const { activeTabId, tabs, openNewTab } = useWorkspaceTabsStore.getState();
      if (tabs.length >= MAX_WORKSPACE_TABS) {
        notification.warning(
          `Đã đạt tối đa ${MAX_WORKSPACE_TABS} tab đang mở. Đang chuyển trong tab hiện tại.`,
        );
        router.push(href);
        return;
      }

      const created = openNewTab(href, {
        activate: true,
        openerTabId: activeTabId || null,
        insertAfterActive: true,
      });
      if (created) {
        router.push(href);
      } else {
        router.push(href);
      }
    },
    [router],
  );
}
