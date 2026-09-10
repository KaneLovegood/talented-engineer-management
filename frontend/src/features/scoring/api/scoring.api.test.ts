import type { AxiosResponse } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

function response(config: AxiosResponse['config'], data: unknown): AxiosResponse {
  return {
    config,
    data,
    headers: {},
    status: 200,
    statusText: 'OK',
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('scoring archive requests', () => {
  it('archives only the selected rule-set version', async () => {
    const auth = await import('@/features/auth/api/auth.api');
    const { archiveVersion } = await import('./scoring.api');
    let request: AxiosResponse['config'] | undefined;
    auth.apiClient.defaults.adapter = async (config) => {
      request = config;
      return response(config, {});
    };

    await archiveVersion('version-selected');

    expect(request?.method).toBe('post');
    expect(request?.url).toBe('/scoring/versions/version-selected/archive');
  });

  it('does not send an internally generated criterion code when updating', async () => {
    const auth = await import('@/features/auth/api/auth.api');
    const { saveCriterion } = await import('./scoring.api');
    let request: AxiosResponse['config'] | undefined;
    auth.apiClient.defaults.adapter = async (config) => {
      request = config;
      return response(config, {});
    };

    await saveCriterion(
      'version-1',
      {
        code: '01A07A16-3E44-7412-A1B8-71063FBC3876',
        name: 'GPA & Số tín chỉ',
        description: '',
        maxScore: 145,
        fallbackScore: 0,
        inputDefinition: { fields: [] },
        scoring: { groups: [] },
      },
      'criterion-1',
    );

    expect(JSON.parse(request?.data as string)).not.toHaveProperty('code');
  });
});
