'use client';

import { useEffect } from 'react';

import { useAuthSessionStore } from '@/stores/auth.store';

import {
  clearCachedUserAppearance,
  getMyAppearance,
  readCachedUserAppearance,
  USER_APPEARANCE_EVENT,
  userAppearanceStorageKey,
  type UserAppearanceUpdate,
  writeCachedUserAppearance,
} from '../api/user-appearance.api';
import { applyAppearanceTheme } from '../lib/appearance-theme';
import type { AppearanceTheme } from '../types/appearance-theme.types';

export function AppearanceThemeSync({ defaultTheme }: { defaultTheme: AppearanceTheme }) {
  const status = useAuthSessionStore((state) => state.status);
  const userId = useAuthSessionStore((state) => state.user?.id);

  useEffect(() => {
    const controller = new AbortController();
    const activeId = status === 'authenticated' ? userId : undefined;
    let personalTheme = activeId ? readCachedUserAppearance(activeId) : null;
    let revision = 0;
    const apply = () => applyAppearanceTheme(personalTheme ?? defaultTheme);
    apply();

    if (activeId) {
      const requestRevision = revision;
      void getMyAppearance(controller.signal)
        .then(({ appearance }) => {
          if (controller.signal.aborted || revision !== requestRevision) {
            return;
          }
          personalTheme = appearance;
          if (appearance) {
            writeCachedUserAppearance(activeId, appearance);
          } else {
            clearCachedUserAppearance(activeId);
          }
          apply();
        })
        .catch(() => {
          /* Keep this account's cache when offline. */
        });
    }

    const handlePersonalUpdate = (event: Event) => {
      const detail = (event as CustomEvent<UserAppearanceUpdate>).detail;
      if (!activeId || detail?.userId !== activeId) {
        return;
      }
      revision++;
      personalTheme = detail.appearance;
      apply();
    };
    const handleStorage = (event: StorageEvent) => {
      if (activeId && (event.key === userAppearanceStorageKey(activeId) || event.key === null)) {
        revision++;
        personalTheme = readCachedUserAppearance(activeId);
        apply();
      }
    };
    window.addEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      controller.abort();
      window.removeEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, [status, userId, defaultTheme]);

  return null;
}
