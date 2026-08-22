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

  it('creates, polls, confirms, and retries an AI batch through stable endpoints', async () => {
    const requests: Array<{ method?: string; url?: string }> = [];
    apiClient.defaults.adapter = async (config) => {
      requests.push({ method: config.method, url: config.url });
      return response(config, config.url?.includes('/confirm') ? { id: 'achievement-1' } : {});
    };
    const {
      confirmAiAchievement,
      createAiAchievementBatch,
      getAiAchievementBatch,
      retryAiExtractionJob,
    } = await import('./achievements.api');
    const file = new File(['pdf'], 'certificate.pdf', { type: 'application/pdf' });

    await createAiAchievementBatch([file]);
    await getAiAchievementBatch('batch-1');
    await confirmAiAchievement('job-1', {
      achievementTypeId: 'type-1',
      attributes: {},
      issuedDate: '2026-08-01',
      issuer: 'IELTS',
      title: 'Chứng chỉ IELTS',
    });
    await retryAiExtractionJob('job-1');

    expect(requests).toEqual([
      { method: 'post', url: '/achievements/ai-batches' },
      { method: 'get', url: '/achievements/ai-batches/batch-1' },
      { method: 'post', url: '/achievements/ai-jobs/job-1/confirm' },
      { method: 'post', url: '/achievements/ai-jobs/job-1/retry' },
    ]);
  });
});
