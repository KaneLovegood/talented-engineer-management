import { createHash } from 'node:crypto';

import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import type { AiAgentRunResult } from './ai-assistant.types';
import { normalizeVietnameseText } from './ai-knowledge.data';

export interface CachedKnowledgeChunk {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  content: string;
  heading: string;
  normalizedSearchText: string;
  source: string;
}

const KB_CHUNKS_KEY = 'ai:kb:chunks:v1';
const KB_VERSION_KEY = 'ai:kb:version';
const KB_TTL_SECONDS = 3600;
const QA_TTL_SECONDS = 43_200;
const MAX_LOCAL_QA_ENTRIES = 120;

const PERSONAL_OR_LIVE_KEYWORDS = [
  'cua toi',
  'cua em',
  'cua minh',
  'ho so cua',
  'trang thai',
  'kiem tra',
  'tom tat',
  'thong ke',
  'bao nhieu',
  'so luong',
  'cho duyet',
  'can duyet',
  'tien do',
  'dang mo',
  'sap het han',
  'han nop cua',
  'diem cua',
  'ket qua cua',
  'lop cua toi',
  'dieu phoi vien cua',
];

const FOLLOW_UP_ANAPHORA = [
  'cai do',
  'viec do',
  'buoc tren',
  'vua roi',
  'tiep theo',
  'con lai',
  'nhu vay',
  'o tren',
  'phan do',
];

const QA_KEY_STOP_WORDS = new Set([
  'la',
  'gi',
  'the',
  'nao',
  'cho',
  'hoi',
  'cach',
  'huong',
  'dan',
  'toi',
  'em',
  'minh',
  'xin',
  'duoc',
  'khong',
  'voi',
  'nhu',
  'va',
  'cua',
  'de',
  'lam',
  'sao',
  'trong',
  've',
]);

@Injectable()
export class AiCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(AiCacheService.name);
  private readonly redis: Redis | null = null;
  private localVersion = 1;
  private localQaCache = new Map<string, { expiresAt: number; value: AiAgentRunResult }>();

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get<string>('REDIS_URL');
    const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
    if (redisUrl && !isTest) {
      try {
        const client = new Redis(redisUrl, {
          enableOfflineQueue: false,
          lazyConnect: false,
          maxRetriesPerRequest: 1,
          retryStrategy: (times) => Math.min(times * 500, 10_000),
        });
        client.on('error', (err) => {
          this.logger.debug(`Redis AI cache offline or unreachable: ${err.message}`);
        });
        this.redis = client;
      } catch (err) {
        this.logger.warn(`Failed to initialize Redis AI cache: ${String(err)}`);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.quit();
      } catch {
        // Ignore shutdown disconnect error
      }
    }
  }

  isRedisReady(): boolean {
    return this.redis?.status === 'ready';
  }

  async getVersion(): Promise<number> {
    if (this.isRedisReady() && this.redis) {
      try {
        const raw = await this.redis.get(KB_VERSION_KEY);
        if (raw) {
          const parsed = Number.parseInt(raw, 10);
          if (Number.isFinite(parsed) && parsed > 0) {
            this.localVersion = parsed;
            return parsed;
          }
        }
      } catch (err) {
        this.logger.debug(`Redis getVersion failed: ${String(err)}`);
      }
    }
    return this.localVersion;
  }

  async getKnowledgeChunks(): Promise<CachedKnowledgeChunk[] | null> {
    if (!this.isRedisReady() || !this.redis) {
      return null;
    }
    try {
      const raw = await this.redis.get(KB_CHUNKS_KEY);
      if (!raw) {
        return null;
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CachedKnowledgeChunk[]) : null;
    } catch (err) {
      this.logger.debug(`Redis getKnowledgeChunks failed: ${String(err)}`);
      return null;
    }
  }

  async setKnowledgeChunks(chunks: CachedKnowledgeChunk[]): Promise<void> {
    if (!this.isRedisReady() || !this.redis) {
      return;
    }
    try {
      await this.redis.set(KB_CHUNKS_KEY, JSON.stringify(chunks), 'EX', KB_TTL_SECONDS);
    } catch (err) {
      this.logger.debug(`Redis setKnowledgeChunks failed: ${String(err)}`);
    }
  }

  async invalidateAll(): Promise<void> {
    this.localVersion += 1;
    this.localQaCache.clear();
    if (!this.isRedisReady() || !this.redis) {
      return;
    }
    try {
      const nextVersion = await this.redis.incr(KB_VERSION_KEY);
      this.localVersion = nextVersion;
      await this.redis.del(KB_CHUNKS_KEY);
    } catch (err) {
      this.logger.warn(`Redis invalidateAll failed: ${String(err)}`);
    }
  }

  isStaticCacheableQuery(userMessage: string, historyLength: number): boolean {
    const trimmed = userMessage.trim();
    if (trimmed.length < 8 || trimmed.length > 500) {
      return false;
    }
    const normalized = normalizeVietnameseText(trimmed);
    if (PERSONAL_OR_LIVE_KEYWORDS.some((kw) => normalized.includes(kw))) {
      return false;
    }
    const isSelfContainedTourStep =
      trimmed.startsWith('Giải thích chi tiết cách làm đúng ở Bước ') ||
      trimmed.startsWith('Về Bước ');
    if (historyLength > 0 && !isSelfContainedTourStep) {
      return !FOLLOW_UP_ANAPHORA.some((kw) => normalized.includes(kw));
    }
    return true;
  }

  async getStaticQaResponse(
    audience: 'STUDENT' | 'STAFF',
    userMessage: string,
  ): Promise<AiAgentRunResult | null> {
    const version = await this.getVersion();
    const key = this.buildQaKey(version, audience, userMessage);

    const localHit = this.localQaCache.get(key);
    if (localHit && localHit.expiresAt > Date.now()) {
      return localHit.value;
    }
    if (localHit) {
      this.localQaCache.delete(key);
    }

    if (!this.isRedisReady() || !this.redis) {
      return null;
    }
    try {
      const raw = await this.redis.get(key);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as AiAgentRunResult;
      if (parsed && typeof parsed.content === 'string' && parsed.content.trim()) {
        this.writeLocalQa(key, parsed);
        return parsed;
      }
    } catch (err) {
      this.logger.debug(`Redis getStaticQaResponse failed: ${String(err)}`);
    }
    return null;
  }

  async setStaticQaResponse(
    audience: 'STUDENT' | 'STAFF',
    userMessage: string,
    result: AiAgentRunResult,
  ): Promise<void> {
    if (!result.content?.trim()) {
      return;
    }
    const version = await this.getVersion();
    const key = this.buildQaKey(version, audience, userMessage);
    this.writeLocalQa(key, result);

    if (!this.isRedisReady() || !this.redis) {
      return;
    }
    try {
      await this.redis.set(key, JSON.stringify(result), 'EX', QA_TTL_SECONDS);
    } catch (err) {
      this.logger.debug(`Redis setStaticQaResponse failed: ${String(err)}`);
    }
  }

  private buildQaKey(version: number, audience: 'STUDENT' | 'STAFF', userMessage: string): string {
    const normalized = normalizeVietnameseText(userMessage).replaceAll(/\s+/g, ' ').trim();
    const tokens = Array.from(
      new Set(
        normalized.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !QA_KEY_STOP_WORDS.has(t)),
      ),
    ).sort();
    const canonical = tokens.length >= 2 ? tokens.join(' ') : normalized;
    const digest = createHash('sha256').update(canonical).digest('hex').slice(0, 24);
    return `ai:qa:v${String(version)}:${audience}:${digest}`;
  }

  private writeLocalQa(key: string, value: AiAgentRunResult): void {
    if (this.localQaCache.size >= MAX_LOCAL_QA_ENTRIES) {
      const oldestKey = this.localQaCache.keys().next().value;
      if (oldestKey) {
        this.localQaCache.delete(oldestKey);
      }
    }
    this.localQaCache.set(key, {
      expiresAt: Date.now() + 10 * 60_000,
      value,
    });
  }
}
