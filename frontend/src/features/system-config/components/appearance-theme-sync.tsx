'use client';

import { useEffect } from 'react';

import { useAuthSessionStore } from '@/stores/auth.store';

import { normalizeSystemConfig } from '../api/system-config.api';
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
import type { SystemConfig } from '../types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

export function AppearanceThemeSync({ defaultTheme }: { defaultTheme: AppearanceTheme }) {
  const status = useAuthSessionStore((state) => state.status);
  const userId = useAuthSessionStore((state) => state.user?.id);

  useEffect(() => {
    const controller = new AbortController();
    let systemTheme = defaultTheme;
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        systemTheme = normalizeSystemConfig(JSON.parse(cached)).appearance;
      }
    } catch {
      /* Ignore invalid browser cache. */
    }
    const activeId = status === 'authenticated' ? userId : undefined;
    let personalTheme = activeId ? readCachedUserAppearance(activeId) : null;
    let revision = 0;
    const apply = () => applyAppearanceTheme(personalTheme ?? systemTheme);
    apply();

    const applyConfig = (config: Partial<SystemConfig>) => {
      if (config.appearance) {
        systemTheme = normalizeSystemConfig(config).appearance;
        apply();
      }
    };
    void fetch('/api/system-config', { signal: controller.signal })
      .then(async (res) => (res.ok ? ((await res.json()) as Partial<SystemConfig>) : null))
      .then((data) => {
        if (!controller.signal.aborted && data) {
          applyConfig(data);
        }
      })
      .catch(() => {
        /* Keep fallback when offline. */
      });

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
    const handleConfigUpdate = (event: Event) => {
      applyConfig((event as CustomEvent<Partial<SystemConfig>>).detail ?? {});
    };
    const handleStorage = (event: StorageEvent) => {
      if (activeId && (event.key === userAppearanceStorageKey(activeId) || event.key === null)) {
        revision++;
        personalTheme = readCachedUserAppearance(activeId);
        apply();
      }
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          applyConfig(JSON.parse(event.newValue));
        } catch {
          /* Ignore invalid cache. */
        }
      }
    };
    window.addEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
    window.addEventListener('kstn_system_config_updated', handleConfigUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      controller.abort();
      window.removeEventListener(USER_APPEARANCE_EVENT, handlePersonalUpdate);
      window.removeEventListener('kstn_system_config_updated', handleConfigUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, [status, userId, defaultTheme]);

  return null;
}
