'use client';

import React, { useEffect, useState } from 'react';

import { getSystemConfig } from '@/features/system-config/api/system-config.api';
import type { SystemConfig } from '@/features/system-config/types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

export function LoginBranding() {
  const [logoUrl, setLogoUrl] = useState<string>('/login/logo.webp');
  const [systemName, setSystemName] = useState<string>('Hệ thống Quản lý Kỹ sư Tài năng');
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<SystemConfig>;
        if (parsed.logoUrl) {
          setLogoUrl(parsed.logoUrl);
        }
        if (parsed.systemName) {
          setSystemName(parsed.systemName);
        }
      }
    } catch {
      // Ignore localStorage parse error
    }

    void getSystemConfig().then((config) => {
      if (config?.logoUrl) {
        setLogoUrl(config.logoUrl);
      }
      if (config?.systemName) {
        setSystemName(config.systemName);
      }
    });

    const handleUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<SystemConfig>;
      if (customEvent.detail?.logoUrl) {
        setLogoUrl(customEvent.detail.logoUrl);
      }
      if (customEvent.detail?.systemName) {
        setSystemName(customEvent.detail.systemName);
      }
    };

    window.addEventListener('kstn_system_config_updated', handleUpdate);
    return () => {
      window.removeEventListener('kstn_system_config_updated', handleUpdate);
    };
  }, []);

  const logoSrc = !imageError && logoUrl ? logoUrl : '/login/logo.webp';

  return (
    <div className="flex flex-col items-center">
      <img
        src={logoSrc}
        onError={() => setImageError(true)}
        alt={systemName}
        className="mx-auto h-auto max-h-20 w-[280px] max-w-full object-contain"
      />
    </div>
  );
}
