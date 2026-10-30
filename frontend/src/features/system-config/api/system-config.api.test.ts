import type { AxiosResponse } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';

import { apiClient } from '@/features/auth/api/auth.api';

import {
  getAdminSystemConfig,
  normalizeSystemConfig,
  sanitizeSystemConfigPayload,
} from './system-config.api';

function response(config: AxiosResponse['config'], data: unknown): AxiosResponse {
  return { config, data, headers: {}, status: 200, statusText: 'OK' };
}

afterEach(() => {
  apiClient.defaults.adapter = undefined;
});

describe('system config API secret handling', () => {
  it('drops an unexpected SMTP password from a config response', () => {
    const normalized = normalizeSystemConfig({
      smtpPassword: 'leaked-secret',
      systemName: 'KSTN',
    } as never);

    expect(normalized).not.toHaveProperty('smtpPassword');
    expect(normalized.systemName).toBe('KSTN');
  });

  it('uses the protected admin endpoint and never exposes a returned password', async () => {
    apiClient.defaults.adapter = async (config) =>
      response(config, {
        smtpPassword: 'backend-regression',
        smtpPasswordConfigured: true,
        systemName: 'KSTN',
      });

    const config = await getAdminSystemConfig();

    expect(config).not.toHaveProperty('smtpPassword');
    expect(config.smtpPasswordConfigured).toBe(true);
  });

  it('keeps the write-only password but removes response-only fields from updates', () => {
    expect(
      sanitizeSystemConfigPayload({
        smtpPassword: 'new-secret',
        smtpPasswordConfigured: true,
      }),
    ).toEqual({ smtpPassword: 'new-secret' });
  });
});
