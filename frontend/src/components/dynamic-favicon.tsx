'use client';

import { useEffect } from 'react';

import { getSystemConfig } from '@/features/system-config/api/system-config.api';
import type { SystemConfig } from '@/features/system-config/types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

function applyFavicon(faviconUrl?: string) {
  if (typeof document === 'undefined' || !faviconUrl) {
    return;
  }

  const trimmed = faviconUrl.trim();
  if (!trimmed) {
    return;
  }

  const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
  let updated = false;

  rels.forEach((rel) => {
    const links = document.querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (links.length > 0) {
      links.forEach((link) => {
        link.href = trimmed;
        updated = true;
      });
    }
  });

  if (!updated) {
    const link = document.createElement('link');
    link.rel = 'icon';
    link.href = trimmed;
    document.head.appendChild(link);
  }
}

export function DynamicFavicon() {
  useEffect(() => {
    // 1. Immediately apply cached favicon if present in localStorage
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as SystemConfig;
        if (parsed.faviconUrl) {
          applyFavicon(parsed.faviconUrl);
        }
      }
    } catch {
      // Ignore localStorage parse error
    }

    // 2. Fetch fresh config from backend API
    void getSystemConfig().then((config) => {
      if (config?.faviconUrl) {
        applyFavicon(config.faviconUrl);
      }
    });

    // 3. Listen for real-time config updates within same tab
    const handleCustomUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<SystemConfig>;
      if (customEvent.detail?.faviconUrl) {
        applyFavicon(customEvent.detail.faviconUrl);
      }
    };

    // 4. Listen for real-time config updates across other tabs
    const handleStorageUpdate = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as SystemConfig;
          if (parsed.faviconUrl) {
            applyFavicon(parsed.faviconUrl);
          }
        } catch {
          // Ignore
        }
      }
    };

    window.addEventListener('kstn_system_config_updated', handleCustomUpdate);
    window.addEventListener('storage', handleStorageUpdate);

    return () => {
      window.removeEventListener('kstn_system_config_updated', handleCustomUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, []);

  return null;
}
