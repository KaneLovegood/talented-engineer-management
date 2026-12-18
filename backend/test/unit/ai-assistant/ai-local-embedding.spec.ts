import { ConfigService } from '@nestjs/config';

import {
  computeLocalEmbedding,
  LOCAL_EMBEDDING_DIMENSIONS,
  LOCAL_EMBEDDING_MODEL,
} from '../../../src/ai-assistant/ai-local-embedding.helper';
import {
  cosineSimilarity,
  embedTextsBatch,
  resolveEmbeddingProvider,
  resolveEmbeddingTargetWithLocalFallback,
} from '../../../src/ai-assistant/ai-semantic-rag.helper';

describe('local and Ollama embedding support', () => {
  it('computes deterministic normalized vectors without external APIs', () => {
    const a = computeLocalEmbedding('Tiêu chí xét tuyển GPA ngoại ngữ');
    const b = computeLocalEmbedding('tieu chi xet tuyen gpa ngoai ngu');
    const c = computeLocalEmbedding('Cấu hình máy chủ email SMTP');

    expect(a).toHaveLength(LOCAL_EMBEDDING_DIMENSIONS);
    expect(a).toEqual(b);
    expect(cosineSimilarity(a, b)).toBeCloseTo(1, 5);
    expect(cosineSimilarity(a, c)).toBeLessThan(0.3);
  });

  it('falls back to local vectors when no external or Ollama embedding model is configured', async () => {
    const config = new ConfigService({ OLLAMA_BASE_URL: 'http://kstn-ollama:11434' });
    expect(resolveEmbeddingProvider(config)).toBeNull();

    const target = resolveEmbeddingTargetWithLocalFallback(config);
    expect(target?.provider).toBe('local');
    expect(target?.model).toBe(LOCAL_EMBEDDING_MODEL);

    const vectors = await embedTextsBatch(target!, ['Hồ sơ xét tuyển KSTN', '']);
    expect(vectors).toBeNull();

    const valid = await embedTextsBatch(target!, ['Hồ sơ xét tuyển KSTN']);
    expect(valid?.[0]).toHaveLength(LOCAL_EMBEDDING_DIMENSIONS);
  });

  it('resolves Ollama embedding provider only when OLLAMA_EMBEDDING_MODEL is explicitly set', () => {
    const config = new ConfigService({
      OLLAMA_BASE_URL: 'http://kstn-ollama:11434/',
      OLLAMA_EMBEDDING_MODEL: 'nomic-embed-text',
    });
    expect(resolveEmbeddingProvider(config)).toEqual({
      baseUrl: 'http://kstn-ollama:11434',
      key: 'env-ollama',
      model: 'nomic-embed-text',
      provider: 'ollama',
    });
  });
});
