import { apiClient } from '@/features/auth/api/auth.api';
import {
  DEFAULT_SYSTEM_CONFIG,
  type SystemConfig,
  type UpdateSystemConfigInput,
} from '@/features/system-config/types/system-config.types';

import { DEFAULT_APPEARANCE_THEME } from '../lib/appearance-theme';

const STORAGE_KEY = 'kstn_system_config_v1';

function withoutSecrets(
  raw: Partial<SystemConfig> | Record<string, unknown>,
): Partial<SystemConfig> {
  const { smtpPassword: _smtpPassword, ...safe } = raw as Record<string, unknown>;
  return safe as Partial<SystemConfig>;
}

export function normalizeSystemConfig(raw: Partial<SystemConfig>): SystemConfig {
  const merged: SystemConfig = {
    ...DEFAULT_SYSTEM_CONFIG,
    ...withoutSecrets(raw),
  };
  return {
    ...merged,
    appearance: DEFAULT_APPEARANCE_THEME,
    robotsIndexing:
      merged.robotsIndexing === true ||
      (typeof merged.robotsIndexing === 'string' &&
        merged.robotsIndexing !== 'NOINDEX_NOFOLLOW' &&
        merged.robotsIndexing !== 'false'),
  };
}

export function sanitizeSystemConfigPayload(
  data: UpdateSystemConfigInput,
): Record<string, unknown> {
  const {
    id: _idField,
    _id,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    __v,
    smtpPasswordConfigured: _smtpPasswordConfigured,
    ...rest
  } = data as Record<string, unknown>;
  const payload: Record<string, unknown> = { ...rest };

  if (typeof payload.robotsIndexing === 'boolean') {
    payload.robotsIndexing = payload.robotsIndexing ? 'INDEX_FOLLOW' : 'NOINDEX_NOFOLLOW';
  }

  return payload;
}

export async function getSystemConfig(): Promise<SystemConfig> {
  try {
    const res = await apiClient.get<SystemConfig>('/system-config');
    if (res.data) {
      const normalized = normalizeSystemConfig(res.data);
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      }
      return normalized;
    }
  } catch {
    // Graceful fallback to localStorage or default config
  }

  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const normalized = normalizeSystemConfig(JSON.parse(stored) as Partial<SystemConfig>);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        return normalized;
      }
    } catch {
      // Ignore JSON parse error
    }
  }

  return DEFAULT_SYSTEM_CONFIG;
}

export async function getAdminSystemConfig(): Promise<SystemConfig> {
  const res = await apiClient.get<SystemConfig>('/system-config/admin');
  return normalizeSystemConfig(res.data);
}

export async function updateSystemConfig(data: UpdateSystemConfigInput): Promise<SystemConfig> {
  const payload = sanitizeSystemConfigPayload(data);
  const res = await apiClient.put<SystemConfig>('/system-config', payload);
  const normalized = normalizeSystemConfig(res.data);

  if (typeof window !== 'undefined') {
    // The admin response is redacted, but only the normalized safe model is ever
    // persisted so a future backend regression cannot place a secret in storage.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutSecrets(normalized)));
    window.dispatchEvent(new CustomEvent('kstn_system_config_updated', { detail: normalized }));
  }

  return normalized;
}

export interface TestSmtpPayload {
  smtpFromEmail?: string;
  smtpFromName?: string;
  smtpHost?: string;
  smtpPassword?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  toEmail?: string;
}

export async function testSmtpConnection(
  input?: string | TestSmtpPayload,
): Promise<{ message: string; success: boolean }> {
  const payload: TestSmtpPayload = typeof input === 'string' ? { toEmail: input } : (input ?? {});
  const res = await apiClient.post<{ message: string; success: boolean }>(
    '/system-config/test-smtp',
    payload,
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
