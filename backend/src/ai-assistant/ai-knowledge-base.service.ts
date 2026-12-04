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
import { SystemConfigService } from '../system-config/system-config.service';
import { AiCacheService } from './ai-cache.service';
import { normalizeRagText, rankKnowledgeChunks } from './ai-rag-scorer';
import { sanitizeUntrustedText } from './ai-security-guard';
import {
  cosineSimilarity,
  embedTextsBatch,
  expandColloquialVietnameseQuery,
  fuseBm25AndVectorRanks,
  resolveEmbeddingProvider,
} from './ai-semantic-rag.helper';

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

function inferAudienceFromFilename(filename: string): 'STUDENT' | 'STAFF' | 'BOTH' {
  const lower = filename.toLowerCase();
  if (lower.includes('sinh-vien') || lower.includes('student')) {
    return 'STUDENT';
  }
  if (
    lower.includes('giang-vien') ||
    lower.includes('staff') ||
    lower.includes('can-bo') ||
    lower.includes('quan-tri')
  ) {
    return 'STAFF';
  }
  return 'BOTH';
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
  if (normalized.includes('nhom cau hoi giang vien')) {
    return 'STAFF';
  }
  return 'BOTH';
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
  private chunkVectors = new Map<string, number[]>();
  private vectorCacheTag = '';
  private vectorFailedUntil = 0;
  private unsubscribeConfigListener: (() => void) | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly systemConfigService: SystemConfigService,
    @Optional() private readonly cacheService?: AiCacheService,
  ) {}

  onModuleInit(): void {
    this.unsubscribeConfigListener =
      this.systemConfigService.registerUpdateListener?.(() => {
        void this.invalidate();
      }) ?? null;
  }

  onModuleDestroy(): void {
    this.unsubscribeConfigListener?.();
    this.unsubscribeConfigListener = null;
  }

  async warmup(): Promise<number> {
    const chunks = await this.loadAllChunks(true);
    return chunks.length;
  }

  async invalidate(): Promise<void> {
    this.cachedChunks = [];
    this.cacheLoadedAt = 0;
    this.cachedVersion = 0;
    this.chunkVectors.clear();
    this.vectorCacheTag = '';
    this.vectorFailedUntil = 0;
    await this.cacheService?.invalidateAll();
  }

  async getStats(): Promise<{ customDocCount: number; totalChunks: number }> {
    const chunks = await this.loadAllChunks();
    const customSources = new Set(
      chunks.filter((c) => c.source.startsWith('tro-ly-ao:')).map((c) => c.source),
    );
    return {
      customDocCount: customSources.size,
      totalChunks: chunks.length,
    };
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
    const expandedQuery = expandColloquialVietnameseQuery(trimmed);

    const bm25Ranked = rankKnowledgeChunks({
      chunks: allowedChunks,
      currentPath,
      maxResults: Math.max(maxResults * 2, 8),
      query: expandedQuery,
    });

    const vectorRanked = await this.rankChunksByVector(allowedChunks, trimmed, maxResults * 2);
    const finalRanked =
      vectorRanked.length > 0
        ? fuseBm25AndVectorRanks({
            bm25Ranked,
            getChunkId: (c) => `${c.source}::${c.heading}`,
            maxResults,
            vectorRanked,
          })
        : bm25Ranked.slice(0, maxResults);

    return finalRanked.map(({ chunk, score }) => ({
      excerpt: chunk.content.length > 1200 ? `${chunk.content.slice(0, 1200)}...` : chunk.content,
      heading: chunk.heading,
      score,
      source: chunk.source,
    }));
  }

  private async rankChunksByVector(
    allowedChunks: KnowledgeChunk[],
    query: string,
    maxResults: number,
  ): Promise<Array<{ chunk: KnowledgeChunk; score: number }>> {
    if (allowedChunks.length === 0 || Date.now() < this.vectorFailedUntil) {
      return [];
    }
    const config = await this.systemConfigService.getConfig().catch(() => null);
    const target = resolveEmbeddingProvider(this.configService, config?.assistantConfig?.providers);
    if (!target) {
      return [];
    }

    const cacheTag = `${target.key}:${this.cachedVersion}:${this.cachedChunks.length}`;
    if (this.vectorCacheTag !== cacheTag || this.chunkVectors.size === 0) {
      const all = this.cachedChunks.slice(0, 120);
      const texts = all.map((c) => `${c.heading}\n${c.content.slice(0, 600)}`);
      const vectors = await embedTextsBatch(target, texts);
      if (!vectors) {
        this.vectorFailedUntil = Date.now() + 120_000;
        return [];
      }
      this.chunkVectors.clear();
      all.forEach((chunk, idx) => {
        if (vectors[idx]?.length) {
          this.chunkVectors.set(`${chunk.source}::${chunk.heading}`, vectors[idx]);
        }
      });
      this.vectorCacheTag = cacheTag;
    }

    const queryVecs = await embedTextsBatch(target, [query], 5_000);
    const qVec = queryVecs?.[0];
    if (!qVec?.length) {
      this.vectorFailedUntil = Date.now() + 60_000;
      return [];
    }

    return allowedChunks
      .map((chunk) => {
        const vec = this.chunkVectors.get(`${chunk.source}::${chunk.heading}`);
        return { chunk, score: vec ? cosineSimilarity(qVec, vec) : 0 };
      })
      .filter((item) => item.score >= 0.38)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);
  }

  private isChunkAllowed(audience: KnowledgeChunk['audience'], isStudent: boolean): boolean {
    if (audience === 'BOTH') {
      return true;
    }
    return isStudent ? audience === 'STUDENT' : audience === 'STAFF';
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
      const chunks: KnowledgeChunk[] = [
        ...splitMarkdownIntoChunks(
          config.studentGuide || '',
          'system-config:studentGuide',
          'STUDENT',
          1.05,
        ),
        ...splitMarkdownIntoChunks(
          config.staffGuide || '',
          'system-config:staffGuide',
          'STAFF',
          1.05,
        ),
      ];

      const assistantConf = config.assistantConfig;
      if (assistantConf?.knowledgeDocuments?.length) {
        for (const doc of assistantConf.knowledgeDocuments) {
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
