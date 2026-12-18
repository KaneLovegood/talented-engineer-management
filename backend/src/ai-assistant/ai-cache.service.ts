import { createHash } from 'node:crypto';

import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { createRedisRetryStrategy, formatRedisError } from '../common/redis/redis-error.util';
import type { AiAgentRunResult } from './ai-assistant.types';
import { normalizeVietnameseText } from './ai-knowledge.data';
import { readEmbeddings, writeEmbeddings } from './ai-vector-cache.helper';

export interface CachedKnowledgeChunk {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  content: string;
  heading: string;
  normalizedSearchText: string;
  priority?: number;
  source: string;
}

const KB_CHUNKS_KEY = 'ai:kb:chunks:v2';
const KB_VERSION_KEY = 'ai:kb:version';
const KB_TTL_SECONDS = 3600;
const QA_TTL_SECONDS = 43_200;
const QA_STATS_TTL_SECONDS = 2_592_000;
const VERSION_CACHE_TTL_MS = 10_000;
const LOCAL_QA_TTL_MS = 10 * 60_000;
const USER_REPEAT_TTL_MS = 30_000;
const MAX_USER_REPEAT_TTL_MS = 60_000;
const MAX_LOCAL_QA_ENTRIES = 160;
const MAX_USER_REPEAT_ENTRIES = 100;

const PERSONAL_OR_LIVE_KEYWORDS = [
  'cua toi|cua em|cua minh|cua ban than|ho so cua|diem cua|ket qua cua|lop cua',
  'lich cua|thanh tich cua|kho thanh tich cua|dieu phoi vien cua|ai la dieu phoi vien',
  'dieu phoi vien phu trach|thong bao chua doc|thong bao moi|thong bao cua|chua doc',
  'trang thai|kiem tra|tom tat|thong ke|cho duyet|can duyet|tien do|dang mo',
  'sap het han|han nop|deadline|uoc tinh|tinh thu|du kien|su kien|nhiem vu',
  'tuan nay|hom nay|thang nay|ngay mai|dot nao|dot nay|dot hien tai|dot xet tuyen hien tai',
  'con bao nhieu|con lai bao nhieu|con trong|dang co bao nhieu|hien co bao nhieu',
  'toi co bao nhieu|em co bao nhieu|minh co bao nhieu|toi da nop|em da nop|minh da nop',
  'toi da luu|em da luu|minh da luu|toi da co|toi da dat|toi da tao|toi da gui',
  'tao lich|nhac toi|nhac em|nhac minh|toi ten|em ten|minh ten|ten toi|ten em|ten minh',
  'mssv|ma so sinh vien|ma giang vien|ma so cua|ma so la gi|toi thuoc|em thuoc|minh thuoc',
  'khoa nao|nganh nao|toi phu trach|em phu trach|minh phu trach|pham vi phu trach|pham vi cua',
  'ho so nay|chuong trinh nay|trang nay|lop nay|sinh vien nay|tieu chi nay|dang xem|dang o trang',
  'da luu bao nhieu|hien tai co|may diem|bao nhieu diem',
].flatMap((group) => group.split('|'));

const QUANTITY_KEYWORDS = ['bao nhieu', 'so luong'];

const STATIC_POLICY_NOUNS =
  'toi da|mb|dung luong|muc|dinh dang|quy dinh|phuong phap|buoc|gioi han|kho thanh tich'.split('|');

const PERSONAL_PAST_ACTION_REGEX = /(?:^|\s)(?:tôi|em|mình)\s+đã(?:\s|$)/i;

const QA_KEY_STOP_WORDS = new Set(
  'la gi the nao cho hoi cach huong dan toi em minh xin duoc voi nhu va cua de lam sao trong ve'.split(
    ' ',
  ),
);

@Injectable()
export class AiCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(AiCacheService.name);
  private readonly redis: Redis | null = null;
  private localVersion = 1;
  private versionCachedAt = 0;
  private localQaCache = new Map<string, { expiresAt: number; value: AiAgentRunResult }>();
  private userRepeatCache = new Map<string, { expiresAt: number; value: AiAgentRunResult }>();
  private qaHits = 0;
  private qaMisses = 0;
  private hasLoggedDisconnect = false;

  constructor(private readonly configService: ConfigService) {
    const redisUrl = this.configService.get<string>('REDIS_URL');
    const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
    if (redisUrl && !isTest) {
      try {
        const client = new Redis(redisUrl, {
          enableOfflineQueue: false,
          lazyConnect: false,
          maxRetriesPerRequest: 1,
          retryStrategy: createRedisRetryStrategy(),
        });
        client.on('ready', () => {
          this.hasLoggedDisconnect = false;
        });
        client.on('error', (err) => {
          if (!this.hasLoggedDisconnect) {
            this.hasLoggedDisconnect = true;
            this.logger.debug(`Redis AI cache offline or unreachable: ${formatRedisError(err)}`);
          }
        });
        this.redis = client;
      } catch (err) {
        this.logger.warn(`Failed to initialize Redis AI cache: ${formatRedisError(err)}`);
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

  getEmbeddings(keys: string[]): Promise<Array<number[] | null>> {
    return readEmbeddings(this.redis, keys);
  }

  setEmbeddings(entries: Array<{ key: string; vector: number[] }>): Promise<void> {
    return writeEmbeddings(this.redis, entries);
  }

  async getCacheStats(): Promise<{
    hits: number;
    localEntries: number;
    misses: number;
    redisReady: boolean;
    version: number;
  }> {
    const version = await this.getVersion();
    const redisReady = this.isRedisReady();
    let hits = this.qaHits;
    let misses = this.qaMisses;

    if (redisReady && this.redis) {
      try {
        const hitsKey = this.buildStatsKey(version, 'hits');
        const missesKey = this.buildStatsKey(version, 'misses');
        const rawValues =
          typeof this.redis.mget === 'function'
            ? await this.redis.mget(hitsKey, missesKey)
            : await Promise.all([this.redis.get(hitsKey), this.redis.get(missesKey)]);
        const parsedHits = this.parseNonNegativeCounter(rawValues?.[0]);
        const parsedMisses = this.parseNonNegativeCounter(rawValues?.[1]);
        if (parsedHits !== null) {
          hits = Math.max(parsedHits, this.qaHits);
        }
        if (parsedMisses !== null) {
          misses = Math.max(parsedMisses, this.qaMisses);
        }
      } catch (err) {
        this.logger.debug(`Redis getCacheStats failed: ${String(err)}`);
      }
    }

    return {
      hits,
      localEntries: this.localQaCache.size,
      misses,
      redisReady,
      version,
    };
  }

  async getVersion(forceRefresh = false): Promise<number> {
    const now = Date.now();
    if (
      !forceRefresh &&
      this.versionCachedAt > 0 &&
      now - this.versionCachedAt < VERSION_CACHE_TTL_MS
    ) {
      return this.localVersion;
    }

    if (this.isRedisReady() && this.redis) {
      try {
        const raw = await this.redis.get(KB_VERSION_KEY);
        if (raw) {
          const parsed = Number.parseInt(raw, 10);
          if (Number.isFinite(parsed) && parsed > 0 && parsed !== this.localVersion) {
            this.localVersion = parsed;
            this.qaHits = 0;
            this.qaMisses = 0;
            this.localQaCache.clear();
            this.userRepeatCache.clear();
          }
        }
        this.versionCachedAt = now;
        return this.localVersion;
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
    const previousVersion = this.localVersion;
    this.localVersion = previousVersion + 1;
    this.versionCachedAt = 0;
    this.qaHits = 0;
    this.qaMisses = 0;
    this.localQaCache.clear();
    this.userRepeatCache.clear();
    if (!this.isRedisReady() || !this.redis) {
      return;
    }
    try {
      let nextVersion = await this.redis.incr(KB_VERSION_KEY);
      if (nextVersion <= previousVersion) {
        nextVersion = await this.redis.incr(KB_VERSION_KEY);
      }
      this.localVersion = Math.max(nextVersion, previousVersion + 1);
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
    const isSelfContainedTourStep =
      trimmed.startsWith('Giải thích chi tiết cách làm đúng ở Bước ') ||
      trimmed.startsWith('Về Bước ');
    if (historyLength > 0 && !isSelfContainedTourStep) {
      return false;
    }
    if (PERSONAL_PAST_ACTION_REGEX.test(trimmed)) {
      return false;
    }
    const normalized = normalizeVietnameseText(trimmed);
    const normalizedClean = normalized.replaceAll(/[^a-z0-9]+/g, ' ').trim();
    if (/\b(gpa|ielts|toeic|tieu chi|dieu kien|xet tuyen)\b/.test(normalizedClean)) {
      return false;
    }
    const normalizedPadded = ` ${normalizedClean} `;

    if (PERSONAL_OR_LIVE_KEYWORDS.some((kw) => normalizedClean.includes(kw))) {
      return false;
    }
    const hasQuantityKeyword = QUANTITY_KEYWORDS.some((kw) => normalizedClean.includes(kw));
    if (hasQuantityKeyword) {
      const hasStaticPolicyNoun = STATIC_POLICY_NOUNS.some((noun) =>
        normalizedPadded.includes(` ${noun} `),
      );
      if (!hasStaticPolicyNoun) {
        return false;
      }
    }
    return true;
  }

  async getStaticQaResponse(
    scopeKey: string,
    userMessage: string,
  ): Promise<AiAgentRunResult | null> {
    const version = await this.getVersion();
    const key = this.buildQaKey(version, scopeKey, userMessage);

    const localHit = this.localQaCache.get(key);
    if (localHit && localHit.expiresAt > Date.now()) {
      this.recordQaStat(version, 'hits');
      return localHit.value;
    }
    if (localHit) {
      this.localQaCache.delete(key);
    }

    if (!this.isRedisReady() || !this.redis) {
      this.recordQaStat(version, 'misses');
      return null;
    }
    try {
      const raw = await this.redis.get(key);
      if (!raw) {
        this.recordQaStat(version, 'misses');
        return null;
      }
      const parsed = JSON.parse(raw) as AiAgentRunResult;
      if (parsed && typeof parsed.content === 'string' && parsed.content.trim()) {
        this.writeLocalQa(key, parsed);
        this.recordQaStat(version, 'hits');
        return parsed;
      }
    } catch (err) {
      this.logger.debug(`Redis getStaticQaResponse failed: ${String(err)}`);
    }
    this.recordQaStat(version, 'misses');
    return null;
  }

  async setStaticQaResponse(
    scopeKey: string,
    userMessage: string,
    result: AiAgentRunResult,
  ): Promise<void> {
    if (!result.content?.trim() || result.pendingAction) {
      return;
    }
    const version = await this.getVersion();
    const key = this.buildQaKey(version, scopeKey, userMessage);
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

  getUserRepeatResponse(userId: string, userMessage: string): AiAgentRunResult | null {
    const trimmedUserId = userId.trim();
    const trimmedMessage = userMessage.trim();
    if (!trimmedUserId || !trimmedMessage) {
      return null;
    }
    const key = this.buildUserRepeatKey(trimmedUserId, trimmedMessage);
    const hit = this.userRepeatCache.get(key);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.value;
    }
    if (hit) {
      this.userRepeatCache.delete(key);
    }
    return null;
  }

  setUserRepeatResponse(
    userId: string,
    userMessage: string,
    result: AiAgentRunResult,
    ttlMs = USER_REPEAT_TTL_MS,
  ): void {
    const trimmedUserId = userId.trim();
    const trimmedMessage = userMessage.trim();
    if (!trimmedUserId || !trimmedMessage || !result.content?.trim() || result.pendingAction) {
      return;
    }
    const effectiveTtlMs =
      Number.isFinite(ttlMs) && ttlMs > 0
        ? Math.min(ttlMs, MAX_USER_REPEAT_TTL_MS)
        : USER_REPEAT_TTL_MS;
    const key = this.buildUserRepeatKey(trimmedUserId, trimmedMessage);
    this.writeBoundedEntry(
      this.userRepeatCache,
      MAX_USER_REPEAT_ENTRIES,
      key,
      result,
      effectiveTtlMs,
    );
  }

  invalidateUserRepeatCache(userId?: string): void {
    if (!userId) {
      this.userRepeatCache.clear();
      return;
    }
    const marker = `:${userId.trim()}:`;
    for (const key of this.userRepeatCache.keys()) {
      if (key.includes(marker)) {
        this.userRepeatCache.delete(key);
      }
    }
  }

  private buildQaKey(version: number, scopeKey: string, userMessage: string): string {
    const normalized = normalizeVietnameseText(userMessage).replaceAll(/\s+/g, ' ').trim();
    const tokens = Array.from(
      new Set(
        normalized.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !QA_KEY_STOP_WORDS.has(t)),
      ),
    ).sort();
    const canonical = tokens.length >= 2 ? tokens.join(' ') : normalized;
    const digest = createHash('sha256').update(canonical).digest('hex').slice(0, 24);
    return `ai:qa:v${String(version)}:${scopeKey}:${digest}`;
  }

  private buildUserRepeatKey(userId: string, userMessage: string): string {
    const normalized = normalizeVietnameseText(userMessage)
      .replaceAll(/[^a-z0-9]+/g, ' ')
      .trim();
    const canonical = normalized || userMessage.trim();
    const digest = createHash('sha256').update(canonical).digest('hex').slice(0, 24);
    return `u:${String(this.localVersion)}:${userId}:${digest}`;
  }

  private buildStatsKey(version: number, metric: 'hits' | 'misses'): string {
    return `ai:qa:stats:v${String(version)}:${metric}`;
  }

  private parseNonNegativeCounter(raw: string | null | undefined): number | null {
    if (raw === null || raw === undefined) {
      return null;
    }
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  private recordQaStat(version: number, metric: 'hits' | 'misses'): void {
    if (metric === 'hits') {
      this.qaHits += 1;
    } else {
      this.qaMisses += 1;
    }
    if (!this.isRedisReady() || !this.redis) {
      return;
    }
    const key = this.buildStatsKey(version, metric);
    const redis = this.redis;
    void redis
      .incr(key)
      .then(() => {
        if (typeof redis.expire === 'function') {
          return redis.expire(key, QA_STATS_TTL_SECONDS);
        }
        return undefined;
      })
      .catch((err: unknown) => {
        this.logger.debug(`Redis recordQaStat(${metric}) failed: ${String(err)}`);
      });
  }

  private writeLocalQa(key: string, value: AiAgentRunResult): void {
    this.writeBoundedEntry(this.localQaCache, MAX_LOCAL_QA_ENTRIES, key, value, LOCAL_QA_TTL_MS);
  }

  private writeBoundedEntry(
    cache: Map<string, { expiresAt: number; value: AiAgentRunResult }>,
    maxEntries: number,
    key: string,
    value: AiAgentRunResult,
    ttlMs: number,
  ): void {
    if (cache.size >= maxEntries && !cache.has(key)) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) {
        cache.delete(oldestKey);
      }
    }
    cache.set(key, {
      expiresAt: Date.now() + ttlMs,
      value,
    });
  }
}
