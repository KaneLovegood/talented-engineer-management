import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AuthUser } from '../auth/auth.types';
import type { AssistantProviderConfig } from '../system-config/assistant-config.defaults';
import { SystemConfigService } from '../system-config/system-config.service';
import { AiCacheService } from './ai-cache.service';
import { QueryEmbeddingCache } from './ai-query-embedding.helper';
import {
  buildChunkDedupKey,
  extractChunkSectionPrefix,
  normalizeRagText,
  rankKnowledgeChunks,
} from './ai-rag-scorer';
import { AiRagStoreService, ragCorpusVersion } from './ai-rag-store.service';
import { sanitizeUntrustedText } from './ai-security-guard';
import {
  cosineSimilarity,
  type EmbeddingProviderTarget,
  extractColloquialSemanticTerms,
  fuseBm25AndVectorRanks,
  resolveEmbeddingTargetWithLocalFallback,
} from './ai-semantic-rag.helper';
import { loadDocumentEmbeddings } from './ai-vector-cache.helper';

export interface KnowledgeChunk {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  content: string;
  heading: string;
  normalizedSearchText: string;
  priority?: number;
  source: string;
}

export interface KnowledgeSearchHit {
  excerpt: string;
  heading: string;
  score: number;
  source: string;
}

const SAFE_MD_FILE_PATTERN = /^[a-zA-Z0-9._-]+\.md$/;
const L1_CACHE_TTL_MS = 300_000;
const VECTOR_WARMUP_COOLDOWN_MS = 120_000;
const QUERY_EMBED_COOLDOWN_MS = 60_000;

const STAFF_FILENAME_MARKERS = ['giang-vien', 'staff', 'can-bo', 'quan-tri'];

function inferAudienceFromFilename(filename: string): 'STUDENT' | 'STAFF' | 'BOTH' {
  const lower = filename.toLowerCase();
  if (lower.includes('sinh-vien') || lower.includes('student')) {
    return 'STUDENT';
  }
  return STAFF_FILENAME_MARKERS.some((marker) => lower.includes(marker)) ? 'STAFF' : 'BOTH';
}

function inferSectionAudience(
  fileAudience: 'STUDENT' | 'STAFF' | 'BOTH',
  sectionHeader: string,
): 'STUDENT' | 'STAFF' | 'BOTH' {
  if (fileAudience !== 'BOTH') {
    return fileAudience;
  }
  const normalized = normalizeRagText(sectionHeader);
  if (normalized.includes('nhom cau hoi sinh vien')) {
    return 'STUDENT';
  }
  return normalized.includes('nhom cau hoi giang vien') ? 'STAFF' : 'BOTH';
}

function splitMarkdownIntoChunks(
  markdown: string,
  source: string,
  fileAudience: 'STUDENT' | 'STAFF' | 'BOTH',
  priority = 1,
): KnowledgeChunk[] {
  const lines = markdown.split(/\r?\n/);
  const chunks: KnowledgeChunk[] = [];
  let currentGroupAudience = fileAudience;
  let currentSectionHeading = '';
  let currentHeading = source;
  let buffer: string[] = [];

  const flush = () => {
    const rawBody = buffer.join('\n').trim();
    if (!rawBody) {
      return;
    }
    const body = sanitizeUntrustedText(rawBody);
    const heading = sanitizeUntrustedText(currentHeading);
    chunks.push({
      audience: currentGroupAudience,
      content: body,
      heading,
      normalizedSearchText: normalizeRagText(`${heading}\n${body}`),
      priority,
      source,
    });
  };

  for (const line of lines) {
    const h2 = /^##\s+(.+)$/.exec(line);
    if (h2) {
      flush();
      currentSectionHeading = h2[1].trim();
      currentHeading = currentSectionHeading;
      currentGroupAudience = inferSectionAudience(fileAudience, currentSectionHeading);
      buffer = [];
      continue;
    }

    const h3 = /^###\s+(.+)$/.exec(line);
    if (h3) {
      flush();
      const subHeading = h3[1].trim();
      currentHeading = currentSectionHeading
        ? `${currentSectionHeading} — ${subHeading}`
        : subHeading;
      buffer = [];
      continue;
    }

    buffer.push(line);
  }

  flush();
  return chunks;
}

@Injectable()
export class AiKnowledgeBaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AiKnowledgeBaseService.name);
  private cachedChunks: KnowledgeChunk[] = [];
  private cacheLoadedAt = 0;
  private cachedVersion = 0;
  private cachedCorpusVersion = '';
  private cachedProviders: AssistantProviderConfig[] | undefined;
  private providersLoadedAt = 0;
  private chunkVectors = new Map<KnowledgeChunk, number[]>();
  private readonly queryEmbeddings = new QueryEmbeddingCache();
  private vectorCacheTag = '';
  private vectorWarmupTag = '';
  private vectorWarmupPromise: Promise<void> | null = null;
  private vectorEpoch = 0;
  private vectorFailedUntil = 0;
  private unsubscribeConfigListener: (() => void) | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly systemConfigService: SystemConfigService,
    @Optional() private readonly cacheService?: AiCacheService,
    @Optional() private readonly ragStore?: AiRagStoreService,
  ) {}

  onModuleInit(): void {
    this.unsubscribeConfigListener =
      this.systemConfigService.registerUpdateListener?.(() => {
        void this.invalidate();
      }) ?? null;
  }

  onModuleDestroy(): void {
    this.vectorEpoch += 1;
    this.vectorWarmupPromise = null;
    this.unsubscribeConfigListener?.();
    this.unsubscribeConfigListener = null;
  }

  async warmup(): Promise<number> {
    const chunks = await this.loadAllChunks(true);
    void this.resolveVectorContext(chunks.length).then((ctx) => {
      if (ctx) {
        this.ensureVectorsWarming(chunks, ctx.target, ctx.cacheTag);
      } else if (chunks.length > 0) {
        this.logger.warn('RAG MongoDB import skipped: no embedding provider configured.');
      }
    });
    return chunks.length;
  }

  async invalidate(): Promise<void> {
    this.vectorEpoch += 1;
    this.cachedChunks = [];
    this.cacheLoadedAt = 0;
    this.cachedVersion = 0;
    this.cachedCorpusVersion = '';
    this.cachedProviders = undefined;
    this.providersLoadedAt = 0;
    this.chunkVectors.clear();
    this.vectorCacheTag = '';
    this.vectorWarmupTag = '';
    this.vectorWarmupPromise = null;
    this.vectorFailedUntil = 0;
    await this.cacheService?.invalidateAll();
  }

  async getStats(): Promise<{ customDocCount: number; totalChunks: number }> {
    const chunks = await this.loadAllChunks();
    const customSources = new Set(
      chunks.filter((c) => c.source.startsWith('tro-ly-ao:')).map((c) => c.source),
    );
    return { customDocCount: customSources.size, totalChunks: chunks.length };
  }

  async search(
    user: AuthUser,
    query: string,
    maxResults = 3,
    currentPath?: string,
  ): Promise<KnowledgeSearchHit[]> {
    const audience = user.roleCodes.includes('STUDENT') ? 'STUDENT' : 'STAFF';
    return this.searchByAudience(audience, query, maxResults, currentPath);
  }

  async searchByAudience(
    audience: 'STUDENT' | 'STAFF',
    query: string,
    maxResults = 3,
    currentPath?: string,
  ): Promise<KnowledgeSearchHit[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const isStudent = audience === 'STUDENT';
    const chunks = await this.loadAllChunks();
    const allowedChunks = chunks.filter((chunk) => this.isChunkAllowed(chunk.audience, isStudent));
    const semanticTerms = extractColloquialSemanticTerms(trimmed);

    const bm25Ranked = rankKnowledgeChunks({
      chunks: allowedChunks,
      currentPath,
      maxResults: Math.max(maxResults * 2, 8),
      query: trimmed,
      semanticTerms,
    });

    const { ranked: vectorRanked, weight: vectorWeight } = await this.rankChunksByVector(
      allowedChunks,
      trimmed,
      maxResults * 2,
    );
    const useVectorFusion =
      vectorRanked.length > 0 &&
      (vectorWeight === 1 || bm25Ranked.length < maxResults || (bm25Ranked[0]?.score ?? 0) < 10);
    const finalRanked = useVectorFusion
      ? fuseBm25AndVectorRanks({
          bm25Ranked,
          getChunkId: (c) => `${c.source}::${c.heading}`,
          getDedupKey: (c) => buildChunkDedupKey(c.heading),
          getSectionKey: (c) => extractChunkSectionPrefix(c.source, c.heading),
          maxPerSection: 2,
          maxResults,
          vectorRanked,
          vectorWeight,
        })
      : bm25Ranked.slice(0, maxResults);

    return finalRanked.map(({ chunk, score }) => ({
      excerpt: chunk.content.length > 1200 ? `${chunk.content.slice(0, 1200)}...` : chunk.content,
      heading: chunk.heading,
      score,
      source: chunk.source,
    }));
  }

  private async getCachedProviders(): Promise<AssistantProviderConfig[] | undefined> {
    const now = Date.now();
    if (this.providersLoadedAt > 0 && now - this.providersLoadedAt < L1_CACHE_TTL_MS) {
      return this.cachedProviders;
    }
    const config = await this.systemConfigService.getConfig().catch(() => null);
    this.cachedProviders = config?.assistantConfig?.providers;
    this.providersLoadedAt = now;
    return this.cachedProviders;
  }

  private async resolveVectorContext(
    chunkCount: number,
  ): Promise<{ cacheTag: string; target: EmbeddingProviderTarget } | null> {
    if (chunkCount === 0 || Date.now() < this.vectorFailedUntil) {
      return null;
    }
    const providers = await this.getCachedProviders();
    const target = resolveEmbeddingTargetWithLocalFallback(this.configService, providers);
    if (!target) {
      return null;
    }
    return {
      cacheTag: `${target.key}:${target.baseUrl}:${target.model}:${this.cachedVersion}:${this.cachedCorpusVersion}`,
      target,
    };
  }

  private ensureVectorsWarming(
    chunks: KnowledgeChunk[],
    target: EmbeddingProviderTarget,
    cacheTag: string,
  ): void {
    const ready = this.vectorCacheTag === cacheTag && this.chunkVectors.size > 0;
    const warming = Boolean(this.vectorWarmupPromise && this.vectorWarmupTag === cacheTag);
    if (chunks.length === 0 || Date.now() < this.vectorFailedUntil || ready || warming) {
      return;
    }

    const epoch = this.vectorEpoch;
    const batchChunks = chunks;
    this.vectorWarmupTag = cacheTag;

    const task = this.indexChunkVectors(batchChunks, target, cacheTag, epoch).finally(() => {
      if (this.vectorWarmupPromise === task) {
        this.vectorWarmupPromise = null;
        this.vectorWarmupTag = '';
      }
    });
    this.vectorWarmupPromise = task;
  }

  private async indexChunkVectors(
    batchChunks: KnowledgeChunk[],
    target: EmbeddingProviderTarget,
    cacheTag: string,
    epoch: number,
  ): Promise<void> {
    try {
      if (target.provider === 'local') {
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
      const texts = batchChunks.map((c) => `${c.heading}\n${c.content.slice(0, 600)}`);
      const vectors = this.ragStore
        ? await this.ragStore.loadOrImport(batchChunks, target, this.cacheService)
        : await loadDocumentEmbeddings(target, texts, this.cacheService);
      if (epoch !== this.vectorEpoch) {
        return;
      }
      if (!vectors) {
        this.vectorFailedUntil = Date.now() + VECTOR_WARMUP_COOLDOWN_MS;
        return;
      }
      this.chunkVectors.clear();
      batchChunks.forEach((chunk, idx) => {
        if (vectors[idx]?.length) {
          this.chunkVectors.set(chunk, vectors[idx]);
        }
      });
      this.vectorCacheTag = cacheTag;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`RAG MongoDB import failed: ${msg}`);
      if (epoch === this.vectorEpoch) {
        this.vectorFailedUntil = Date.now() + VECTOR_WARMUP_COOLDOWN_MS;
      }
    }
  }

  private async rankChunksByVector(
    allowedChunks: KnowledgeChunk[],
    query: string,
    maxResults: number,
  ): Promise<{ ranked: Array<{ chunk: KnowledgeChunk; score: number }>; weight: number }> {
    const empty = { ranked: [], weight: 1 };
    if (allowedChunks.length === 0) {
      return empty;
    }
    const ctx = await this.resolveVectorContext(this.cachedChunks.length);
    if (!ctx) {
      return empty;
    }
    if (this.vectorCacheTag !== ctx.cacheTag || this.chunkVectors.size === 0) {
      this.ensureVectorsWarming(this.cachedChunks, ctx.target, ctx.cacheTag);
      return empty;
    }

    const qVec = await this.queryEmbeddings.get(ctx.target, query);
    if (!qVec?.length) {
      this.vectorFailedUntil = Date.now() + QUERY_EMBED_COOLDOWN_MS;
      return empty;
    }

    const minScore = ctx.target.provider === 'local' ? 0.45 : 0.38;
    const ranked = allowedChunks
      .map((chunk) => {
        const vec = this.chunkVectors.get(chunk);
        return { chunk, score: vec ? cosineSimilarity(qVec, vec) : 0 };
      })
      .filter((item) => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);
    return { ranked, weight: ctx.target.provider === 'local' ? 0.15 : 1 };
  }

  private isChunkAllowed(audience: KnowledgeChunk['audience'], isStudent: boolean): boolean {
    return audience === 'BOTH' || (isStudent ? audience === 'STUDENT' : audience === 'STAFF');
  }

  private async loadAllChunks(forceRefresh = false): Promise<KnowledgeChunk[]> {
    const now = Date.now();
    const currentVersion = (await this.cacheService?.getVersion()) ?? 1;
    if (
      !forceRefresh &&
      this.cachedChunks.length > 0 &&
      this.cachedVersion === currentVersion &&
      now - this.cacheLoadedAt < L1_CACHE_TTL_MS
    ) {
      return this.cachedChunks;
    }

    if (!forceRefresh && this.cacheService) {
      const redisChunks = await this.cacheService.getKnowledgeChunks();
      if (redisChunks && redisChunks.length > 0) {
        this.cachedChunks = redisChunks;
        this.cachedCorpusVersion = ragCorpusVersion(redisChunks);
        this.cacheLoadedAt = now;
        this.cachedVersion = currentVersion;
        return this.cachedChunks;
      }
    }

    const [fileChunks, configChunks] = await Promise.all([
      this.loadFileChunks(),
      this.loadSystemConfigChunks(),
    ]);
    const combined = [...configChunks, ...fileChunks];
    this.cachedChunks = combined;
    this.cachedCorpusVersion = ragCorpusVersion(combined);
    this.cacheLoadedAt = now;
    this.cachedVersion = currentVersion;
    if (combined.length > 0) {
      await this.cacheService?.setKnowledgeChunks(combined);
    }
    return this.cachedChunks;
  }

  private async loadSystemConfigChunks(): Promise<KnowledgeChunk[]> {
    try {
      const config = await this.systemConfigService.getConfig();
      this.cachedProviders = config.assistantConfig?.providers;
      this.providersLoadedAt = Date.now();
      const studentGuide = config.studentGuide ?? '';
      const staffGuide = config.staffGuide ?? '';
      const chunks: KnowledgeChunk[] = [
        ...splitMarkdownIntoChunks(studentGuide, 'system-config:studentGuide', 'STUDENT', 1.05),
        ...splitMarkdownIntoChunks(staffGuide, 'system-config:staffGuide', 'STAFF', 1.05),
      ];

      for (const doc of config.assistantConfig?.knowledgeDocuments ?? []) {
        if (doc.isActive === false || !doc.content?.trim()) {
          continue;
        }
        chunks.push(
          ...splitMarkdownIntoChunks(
            `## ${doc.title}\n${doc.content}`,
            `tro-ly-ao:${doc.title}`,
            doc.audience ?? 'BOTH',
            1.15,
          ),
        );
      }

      return chunks;
    } catch {
      return [];
    }
  }

  private async loadFileChunks(): Promise<KnowledgeChunk[]> {
    const dir = this.resolveKnowledgeDirectory();
    if (!dir) {
      return [];
    }

    try {
      const entries = await readdir(dir, { withFileTypes: true });
      const mdFiles = entries
        .filter((entry) => entry.isFile() && SAFE_MD_FILE_PATTERN.test(entry.name))
        .map((entry) => entry.name)
        .sort();

      const allChunks: KnowledgeChunk[] = [];
      for (const fileName of mdFiles) {
        const filePath = join(dir, fileName);
        const content = await readFile(filePath, 'utf8');
        const audience = inferAudienceFromFilename(fileName);
        allChunks.push(...splitMarkdownIntoChunks(content, fileName, audience, 1.0));
      }
      return allChunks;
    } catch (error) {
      this.logger.warn(
        `Failed to read knowledge base files: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  private resolveKnowledgeDirectory(): string | null {
    const configured = this.configService.get<string>('AI_KNOWLEDGE_DIR');
    const candidates = [
      configured ? resolve(configured) : null,
      resolve(process.cwd(), 'knowledge-base'),
      resolve(process.cwd(), '..', 'docs', 'ai-training-sample', 'knowledge-base'),
      resolve(process.cwd(), 'docs', 'ai-training-sample', 'knowledge-base'),
    ].filter((item): item is string => Boolean(item));

    return candidates.find((dir) => existsSync(dir)) ?? null;
  }
}
