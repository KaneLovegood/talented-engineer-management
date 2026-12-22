import { createHash } from 'node:crypto';

import type Redis from 'ioredis';

import type { AiCacheService } from './ai-cache.service';
import { type EmbeddingProviderTarget, embedTextsBatch } from './ai-semantic-rag.helper';

const VECTOR_TTL_SECONDS = 30 * 24 * 3600;

export function embeddingCacheKey(target: EmbeddingProviderTarget, text: string): string {
  const identity = JSON.stringify([target.provider, target.baseUrl, target.model, text]);
  return `ai:embedding:v1:${createHash('sha256').update(identity).digest('hex')}`;
}

export function validEmbedding(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 65536 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    value.some((n) => n !== 0)
  );
}

export async function readEmbeddings(
  redis: Redis | null,
  keys: string[],
): Promise<Array<number[] | null>> {
  const misses = keys.map(() => null);
  if (redis?.status !== 'ready' || !keys.length) {
    return misses;
  }
  try {
    const values = await redis.mget(...keys);
    return values.map((raw) => {
      try {
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        return validEmbedding(parsed) ? parsed : null;
      } catch {
        return null;
      }
    });
  } catch {
    return misses;
  }
}

export async function writeEmbeddings(
  redis: Redis | null,
  entries: Array<{ key: string; vector: number[] }>,
): Promise<void> {
  if (redis?.status !== 'ready' || !entries.length) {
    return;
  }
  try {
    const pipeline = redis.pipeline();
    for (const { key, vector } of entries) {
      if (validEmbedding(vector)) {
        pipeline.set(key, JSON.stringify(vector), 'EX', VECTOR_TTL_SECONDS);
      }
    }
    await pipeline.exec();
  } catch {
    /* Redis is an optional cache; keep serving from RAM. */
  }
}

export async function loadDocumentEmbeddings(
  target: EmbeddingProviderTarget,
  texts: string[],
  cache?: AiCacheService,
): Promise<number[][] | null> {
  const keys = texts.map((text) => embeddingCacheKey(target, text));
  const vectors = (await cache?.getEmbeddings(keys)) ?? texts.map(() => null);
  const missing = texts.map((_, index) => index).filter((index) => !vectors[index]);
  if (missing.length) {
    const fresh = await embedTextsBatch(
      target,
      missing.map((index) => texts[index]),
      15_000,
    );
    if (!fresh || fresh.length !== missing.length || !fresh.every(validEmbedding)) {
      return null;
    }
    missing.forEach((index, offset) => {
      vectors[index] = fresh[offset];
    });
    await cache?.setEmbeddings(
      missing.map((index) => ({ key: keys[index], vector: vectors[index]! })),
    );
  }
  const complete = vectors.filter(validEmbedding);
  if (complete.length !== texts.length || complete.some((v) => v.length !== complete[0].length)) {
    return null;
  }
  return complete;
}
