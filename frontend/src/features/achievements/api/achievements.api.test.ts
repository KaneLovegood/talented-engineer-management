import type { AxiosResponse } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/features/auth/api/auth.api';

function response(config: AxiosResponse['config'], data: unknown): AxiosResponse {
  return { config, data, headers: {}, status: 200, statusText: 'OK' };
}

afterEach(() => {
  vi.restoreAllMocks();
  apiClient.defaults.adapter = undefined;
});

describe('achievement intake API', () => {
  it('uploads a manual attachment before submitting the achievement', async () => {
    const requests: Array<{ method?: string; url?: string; data?: unknown }> = [];
    apiClient.defaults.adapter = async (config) => {
      requests.push({ data: config.data, method: config.method, url: config.url });
      return response(
        config,
        config.url === '/attachments'
          ? { id: 'file-1', mimeType: 'application/pdf', originalName: 'award.pdf', sizeBytes: 10 }
          : { id: 'achievement-1' },
      );
    };
    const { createSubmittedAchievement, uploadAchievementAttachment } =
      await import('./achievements.api');
    const attachment = await uploadAchievementAttachment(
      new File(['pdf'], 'award.pdf', { type: 'application/pdf' }),
    );

    await createSubmittedAchievement({
      achievementTypeId: 'type-1',
      attachmentId: attachment.id,
      attributes: {},
      issuedDate: '2026-08-01',
      issuer: 'IUH',
      title: 'Giải thưởng',
    });

    expect(requests.map(({ method, url }) => ({ method, url }))).toEqual([
      { method: 'post', url: '/attachments' },
      { method: 'post', url: '/achievements' },
    ]);
    expect(requests[0].data).toBeInstanceOf(FormData);
    expect(JSON.parse(String(requests[1].data))).toMatchObject({ attachmentId: 'file-1' });
  });
});
