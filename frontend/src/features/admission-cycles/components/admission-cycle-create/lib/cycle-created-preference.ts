'use client';

import { useCallback, useSyncExternalStore } from 'react';

export type CycleCreatedActionPreference = 'ACTIVATE_NOW' | 'EDIT_MORE';

const PREFERENCE_STORAGE_PREFIX = 'kstn_cycle_created_action_pref:';
const listeners = new Set<() => void>();

function notifyPreferenceListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribePreference(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(PREFERENCE_STORAGE_PREFIX)) {
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

export function getCycleCreatedPreferenceKey(userId: string): string {
  return `${PREFERENCE_STORAGE_PREFIX}${userId}`;
}

export function readCycleCreatedPreference(
  userId?: string | null,
): CycleCreatedActionPreference | null {
  if (!userId || typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(getCycleCreatedPreferenceKey(userId));
    if (raw === 'ACTIVATE_NOW' || raw === 'EDIT_MORE') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCycleCreatedPreference(
  userId: string | null | undefined,
  action: CycleCreatedActionPreference,
): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(getCycleCreatedPreferenceKey(userId), action);
    notifyPreferenceListeners();
  } catch {
    // Ignore storage quota or access errors.
  }
}

export function clearCycleCreatedPreference(userId?: string | null): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(getCycleCreatedPreferenceKey(userId));
    notifyPreferenceListeners();
  } catch {
    // Ignore storage removal errors.
  }
}

export function useCycleCreatedPreference(userId?: string | null) {
  const preference = useSyncExternalStore(
    subscribePreference,
    () => readCycleCreatedPreference(userId),
    () => null,
  );

  const save = useCallback(
    (action: CycleCreatedActionPreference) => {
      writeCycleCreatedPreference(userId, action);
    },
    [userId],
  );

  const clear = useCallback(() => {
    clearCycleCreatedPreference(userId);
  }, [userId]);

  return { clear, preference, save };
}
