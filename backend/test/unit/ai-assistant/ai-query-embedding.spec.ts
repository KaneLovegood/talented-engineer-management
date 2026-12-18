import { QueryEmbeddingCache } from '../../../src/ai-assistant/ai-query-embedding.helper';
import {
  type EmbeddingProviderTarget,
  embedTextsBatch,
} from '../../../src/ai-assistant/ai-semantic-rag.helper';

jest.mock('../../../src/ai-assistant/ai-semantic-rag.helper', () => ({
  embedTextsBatch: jest.fn(),
}));

const target: EmbeddingProviderTarget = {
  provider: 'openai-compatible',
  baseUrl: 'https://example.test/v1',
  model: 'model',
  key: 'test',
};

describe('short-lived query embeddings', () => {
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => jest.restoreAllMocks());

  it('coalesces concurrent requests for the same query', async () => {
    jest.mocked(embedTextsBatch).mockResolvedValue([[1, 2]]);
    const cache = new QueryEmbeddingCache();
    expect(await Promise.all([cache.get(target, 'GPA 3.2'), cache.get(target, 'GPA 3.2')])).toEqual(
      [
        [1, 2],
        [1, 2],
      ],
    );
    expect(embedTextsBatch).toHaveBeenCalledTimes(1);
  });

  it('retries failures and refreshes expired entries', async () => {
    let now = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    jest
      .mocked(embedTextsBatch)
      .mockResolvedValueOnce(null)
      .mockResolvedValue([[1, 2]]);
    const cache = new QueryEmbeddingCache();
    expect(await cache.get(target, 'query')).toBeNull();
    expect(await cache.get(target, 'query')).toEqual([1, 2]);
    now = 60_001;
    await cache.get(target, 'query');
    expect(embedTextsBatch).toHaveBeenCalledTimes(3);
  });
});
