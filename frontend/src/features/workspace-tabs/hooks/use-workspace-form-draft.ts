'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { notification } from '@/lib/notification';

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
  const isHydrated = useWorkspaceTabsStore((state) => state.isHydrated);
  const setFormDraft = useWorkspaceTabsStore((state) => state.setFormDraft);
  const clearFormDraft = useWorkspaceTabsStore((state) => state.clearFormDraft);

  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const restoredTabKeyRef = useRef<string | null>(null);
  const skipNextSaveRef = useRef(false);
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;

  const serializedValue = JSON.stringify(value);

  useEffect(() => {
    if (!enabled || !isHydrated || !activeTabId) {
      return;
    }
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
  }, [activeTabId, formKey, enabled, isHydrated]);

  useEffect(() => {
    if (!enabled || !isHydrated || !activeTabId) {
      return;
    }
    const tabKey = `${activeTabId}:${formKey}`;
    if (restoredTabKeyRef.current !== tabKey) {
      return;
    }
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      if (isDirty) {
        try {
          const parsed = JSON.parse(serializedValue) as T;
          setFormDraft(activeTabId, formKey, parsed);
        } catch {
          setFormDraft(activeTabId, formKey, value);
        }
      } else {
        clearFormDraft(activeTabId, formKey);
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
    value,
  ]);

  const clearDraft = useCallback(() => {
    if (activeTabId) {
      clearFormDraft(activeTabId, formKey);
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
