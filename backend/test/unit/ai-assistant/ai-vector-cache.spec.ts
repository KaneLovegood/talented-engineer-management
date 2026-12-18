import type Redis from 'ioredis';

import type { AiCacheService } from '../../../src/ai-assistant/ai-cache.service';
import {
  type EmbeddingProviderTarget,
  embedTextsBatch,
} from '../../../src/ai-assistant/ai-semantic-rag.helper';
import {
  embeddingCacheKey,
  loadDocumentEmbeddings,
  readEmbeddings,
  writeEmbeddings,
} from '../../../src/ai-assistant/ai-vector-cache.helper';

jest.mock('../../../src/ai-assistant/ai-semantic-rag.helper', () => ({
  embedTextsBatch: jest.fn(),
}));

const target: EmbeddingProviderTarget = {
  provider: 'openai-compatible',
  baseUrl: 'https://embedding.example/v1',
  model: 'model-a',
  key: 'test',
};

describe('document embedding cache', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reuses stored embeddings without another provider request after loading into a new process', async () => {
    const cache = {
      getEmbeddings: jest.fn().mockResolvedValue([[1, 2]]),
      setEmbeddings: jest.fn(),
    };
    expect(
      await loadDocumentEmbeddings(target, ['document'], cache as unknown as AiCacheService),
    ).toEqual([[1, 2]]);
    expect(embedTextsBatch).not.toHaveBeenCalled();
  });

  it('embeds only changed or missing documents', async () => {
    const cache = {
      getEmbeddings: jest.fn().mockResolvedValue([[1, 2], null]),
      setEmbeddings: jest.fn(),
    };
    jest.mocked(embedTextsBatch).mockResolvedValue([[3, 4]]);
    expect(
      await loadDocumentEmbeddings(
        target,
        ['unchanged', 'edited'],
        cache as unknown as AiCacheService,
      ),
    ).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(embedTextsBatch).toHaveBeenCalledWith(target, ['edited'], 15_000);
    expect(cache.setEmbeddings).toHaveBeenCalledWith([
      { key: embeddingCacheKey(target, 'edited'), vector: [3, 4] },
    ]);
  });

  it('separates content, models and endpoints without putting API secrets in keys', () => {
    const key = embeddingCacheKey(target, 'a');
    expect(embeddingCacheKey(target, 'b')).not.toBe(key);
    expect(embeddingCacheKey({ ...target, model: 'model-b' }, 'a')).not.toBe(key);
    expect(embeddingCacheKey({ ...target, baseUrl: 'https://other.example' }, 'a')).not.toBe(key);
    expect(embeddingCacheKey({ ...target, apiKey: 'rotated-secret' }, 'a')).toBe(key);
  });

  it('treats corrupt cache entries and disconnected Redis as misses', async () => {
    const redis = {
      status: 'ready',
      mget: jest.fn().mockResolvedValue(['bad json', '[0,0]', '[1,2]']),
    };
    expect(await readEmbeddings(redis as unknown as Redis, ['a', 'b', 'c'])).toEqual([
      null,
      null,
      [1, 2],
    ]);
    expect(await readEmbeddings(null, ['a'])).toEqual([null]);
    await expect(writeEmbeddings(null, [{ key: 'a', vector: [1] }])).resolves.toBeUndefined();
  });
});
