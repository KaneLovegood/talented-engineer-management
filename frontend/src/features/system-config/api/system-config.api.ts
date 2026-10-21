import { apiClient } from '@/features/auth/api/auth.api';
import {
  DEFAULT_SYSTEM_CONFIG,
  type SystemConfig,
  type UpdateSystemConfigInput,
} from '@/features/system-config/types/system-config.types';

const STORAGE_KEY = 'kstn_system_config_v1';

export async function getSystemConfig(): Promise<SystemConfig> {
  try {
    const res = await apiClient.get<SystemConfig>('/system-config');
    if (res.data) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(res.data));
      }
      return res.data;
    }
  } catch {
    // Graceful fallback to localStorage or default config
  }

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_SYSTEM_CONFIG, ...JSON.parse(stored) };
      }
    } catch {
      // Ignore JSON parse error
    }
  }

  return DEFAULT_SYSTEM_CONFIG;
}

export async function updateSystemConfig(data: UpdateSystemConfigInput): Promise<SystemConfig> {
  let updatedConfig: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    ...data,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const prev = stored ? (JSON.parse(stored) as SystemConfig) : DEFAULT_SYSTEM_CONFIG;
      updatedConfig = { ...prev, ...data, updatedAt: new Date().toISOString() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedConfig));
    } catch {
      // Ignore
    }
  }

  try {
    const res = await apiClient.put<SystemConfig>('/system-config', data);
    if (res.data) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(res.data));
        window.dispatchEvent(new CustomEvent('kstn_system_config_updated', { detail: res.data }));
      }
      return res.data;
    }
  } catch {
    try {
      const res = await apiClient.patch<SystemConfig>('/system-config', data);
      if (res.data) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(res.data));
          window.dispatchEvent(new CustomEvent('kstn_system_config_updated', { detail: res.data }));
        }
        return res.data;
      }
    } catch {
      // Backend endpoint might not be deployed yet; local cache already updated
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kstn_system_config_updated', { detail: updatedConfig }));
  }

  return updatedConfig;
}

export async function testSmtpConnection(
  toEmail?: string,
): Promise<{ message: string; success: boolean }> {
  const res = await apiClient.post<{ message: string; success: boolean }>(
    '/system-config/test-smtp',
    { toEmail },
  );
  return res.data;
}

export async function uploadFavicon(
  file: File,
): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post<{
    message: string;
    storageKey: string;
    success: boolean;
    url: string;
  }>('/system-config/upload-favicon', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return res.data;
}

export async function uploadLogo(
  file: File,
): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post<{
    message: string;
    storageKey: string;
    success: boolean;
    url: string;
  }>('/system-config/upload-logo', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return res.data;
}

export async function uploadOgImage(
  file: File,
): Promise<{ message: string; storageKey: string; success: boolean; url: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiClient.post<{
    message: string;
    storageKey: string;
    success: boolean;
    url: string;
  }>('/system-config/upload-og-image', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return res.data;
}
