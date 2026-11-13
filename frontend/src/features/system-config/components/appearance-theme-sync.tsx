'use client';

import { useEffect } from 'react';

import { applyAppearanceTheme } from '../lib/appearance-theme';
import type { SystemConfig } from '../types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

export function AppearanceThemeSync() {
  useEffect(() => {
    // 1. Immediately apply cached appearance from localStorage on mount
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<SystemConfig>;
        if (parsed.appearance) {
          applyAppearanceTheme(parsed.appearance);
        }
      }
    } catch {
      // Ignore cache reading errors
    }

    // 2. Fetch fresh public system config in the background to ensure student / any visitor gets latest theme
    const controller = new AbortController();
    fetch('/api/system-config', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<SystemConfig> | null) => {
        if (data?.appearance) {
          applyAppearanceTheme(data.appearance);
          try {
            const stored = localStorage.getItem(STORAGE_KEY);
            const current = stored ? (JSON.parse(stored) as Record<string, unknown>) : {};
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...data }));
          } catch {
            // Ignore storage write errors
          }
        }
      })
      .catch(() => {
        // Ignore network failure, already using SSR/localStorage fallback
      });

    // 3. Listen to live updates from admin saving or other tabs
    const applyConfig = (config: Partial<SystemConfig>) => {
      if (config.appearance) {
        applyAppearanceTheme(config.appearance);
      }
    };

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        applyConfig(JSON.parse(stored) as Partial<SystemConfig>);
      }
    } catch {
      // Ignore stale or unparseable initial cache
    }

    const handleConfigUpdate = (event: Event) => {
      applyConfig((event as CustomEvent<Partial<SystemConfig>>).detail ?? {});
    };

    const handleStorageUpdate = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) {
        return;
      }
      try {
        applyConfig(JSON.parse(event.newValue) as Partial<SystemConfig>);
      } catch {
        // Ignore stale or invalid cross-tab cache data.
      }
    };

    window.addEventListener('kstn_system_config_updated', handleConfigUpdate);
    window.addEventListener('storage', handleStorageUpdate);
    return () => {
      controller.abort();
      window.removeEventListener('kstn_system_config_updated', handleConfigUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, []);

  return null;
}
