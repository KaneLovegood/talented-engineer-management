import { type EmbeddingProviderTarget, embedTextsBatch } from './ai-semantic-rag.helper';
import { embeddingCacheKey, validEmbedding } from './ai-vector-cache.helper';

/** Short-lived process cache. Never persists personal questions in Redis. */
export class QueryEmbeddingCache {
  private readonly entries = new Map<
    string,
    { expires: number; value: Promise<number[] | null> }
  >();

  async get(target: EmbeddingProviderTarget, query: string): Promise<number[] | null> {
    const key = embeddingCacheKey(target, query);
    const now = Date.now();
    const cached = this.entries.get(key);
    if (cached && cached.expires > now) {
      return cached.value;
    }
    for (const [entryKey, entry] of this.entries) {
      if (entry.expires <= now) {
        this.entries.delete(entryKey);
      }
    }
    if (this.entries.size >= 128) {
      this.entries.delete(this.entries.keys().next().value!);
    }
    const value = embedTextsBatch(target, [query], 1500)
      .then((vectors) => (validEmbedding(vectors?.[0]) ? vectors![0] : null))
      .catch(() => null);
    this.entries.set(key, { expires: now + 60_000, value });
    const vector = await value;
    if (!vector && this.entries.get(key)?.value === value) {
      this.entries.delete(key);
    }
    return vector;
  }
}
