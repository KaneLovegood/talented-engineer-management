'use client';

import { useEffect } from 'react';

import { applyAppearanceTheme } from '../lib/appearance-theme';
import type { SystemConfig } from '../types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

export function AppearanceThemeSync() {
  useEffect(() => {
    const applyConfig = (config: Partial<SystemConfig>) => {
      applyAppearanceTheme(config.appearance);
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
      window.removeEventListener('kstn_system_config_updated', handleConfigUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, []);

  return null;
}
