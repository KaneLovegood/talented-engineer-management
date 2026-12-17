'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { getSystemConfig, normalizeSystemConfig } from '../api/system-config.api';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfig } from '../types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

export function useSystemConfig() {
  const queryClient = useQueryClient();

  const query = useQuery<SystemConfig>({
    queryKey: ['system-config'],
    queryFn: getSystemConfig,
    staleTime: 60_000,
    initialDataUpdatedAt: 0,
    refetchOnWindowFocus: true,
    initialData: () => {
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          if (stored) {
            return normalizeSystemConfig(JSON.parse(stored) as Partial<SystemConfig>);
          }
        } catch {
          // ignore
        }
      }
      return DEFAULT_SYSTEM_CONFIG;
    },
  });

  useEffect(() => {
    const handleCustomUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<SystemConfig>;
      if (customEvent.detail) {
        queryClient.setQueryData(['system-config'], customEvent.detail);
      }
    };

    const handleStorageUpdate = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as SystemConfig;
          queryClient.setQueryData(['system-config'], parsed);
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('kstn_system_config_updated', handleCustomUpdate);
    window.addEventListener('storage', handleStorageUpdate);

    return () => {
      window.removeEventListener('kstn_system_config_updated', handleCustomUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, [queryClient]);

  return {
    ...query,
    config: query.data ?? DEFAULT_SYSTEM_CONFIG,
  };
}
