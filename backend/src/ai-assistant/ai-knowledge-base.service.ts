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
import { sanitizeUntrustedText } from './ai-security-guard';

export interface KnowledgeChunk {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  content: string;
  heading: string;
  normalizedSearchText: string;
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

const STOP_WORDS = new Set([
  'la',
  'gi',
  'nhu',
  'the',
  'nao',
  'o',
  'dau',
  'khi',
  'va',
  'cua',
  'cho',
  'voi',
  'trong',
  'duoc',
  'khong',
  'co',
  'can',
  'lam',
  'sao',
  'de',
  'em',
  'toi',
  'ban',
  'minh',
  'anh',
  'chi',
  'ai',
  'ten',
  'xin',
  'chao',
  'giup',
  'he',
  'thong',
]);

function normalizeText(input: string): string {
  return input
    .replaceAll(/[Đđ]/g, 'd')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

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
  const normalized = normalizeText(sectionHeader);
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
      normalizedSearchText: normalizeText(`${heading}\n${body}`),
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

const SYNONYM_MAP: Record<string, string[]> = {
  'bo sung': ['sua', 'thieu', 'minh chung', 'cap nhat'],
  'cham diem': ['tieu chi', 'tham dinh', 'danh gia', 'thang diem'],
  'dang ky': ['nop ho so', 'xet tuyen', 'ung tuyen'],
  dot: ['chu ky', 'xet tuyen', 'xet duyet'],
  'ho so': ['ung tuyen', 'minh chung', 'thanh tich'],
  lop: ['xep lop', 'chuong trinh', 'danh sach'],
  'minh chung': ['tai lieu', 'file', 'dinh kem', 'thanh tich'],
  'phe duyet': ['trinh duyet', 'trung tuyen', 'xet duyet'],
};

const ROUTE_BOOST_KEYWORDS: Array<{ match: string; keywords: string[] }> = [
  { match: '/scoring', keywords: ['cham diem', 'tieu chi', 'tham dinh'] },
  { match: '/admission-cycles', keywords: ['dot', 'xet tuyen', 'ho so'] },
  { match: '/achievements', keywords: ['thanh tich', 'minh chung', 'khai bao'] },
  { match: '/programs', keywords: ['chuong trinh', 'lop', 'xep lop'] },
  { match: '/templates', keywords: ['bieu mau', 'thu vien mau', 'tieu chi'] },
  { match: '/applications', keywords: ['ho so', 'bo sung', 'nop'] },
];

function expandQueryTokens(normalizedQuery: string, baseTokens: string[]): string[] {
  const expanded = new Set(baseTokens);
  for (const [phrase, synonyms] of Object.entries(SYNONYM_MAP)) {
    if (normalizedQuery.includes(phrase)) {
      for (const syn of synonyms) {
        for (const part of syn.split(' ')) {
          if (part.length >= 2) {
            expanded.add(part);
          }
        }
      }
    }
  }
  return Array.from(expanded);
}

@Injectable()
export class AiKnowledgeBaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AiKnowledgeBaseService.name);
  private cachedChunks: KnowledgeChunk[] = [];
  private cacheLoadedAt = 0;
  private cachedVersion = 0;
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
    await this.cacheService?.invalidateAll();
  }

  async search(
    user: AuthUser,
    query: string,
    maxResults = 3,
    currentPath?: string,
  ): Promise<KnowledgeSearchHit[]> {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const isStudent = user.roleCodes.includes('STUDENT');
    const chunks = await this.loadAllChunks();
    const baseTokens = normalizeText(trimmed)
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));

    if (baseTokens.length === 0) {
      return [];
    }

    const minScore = baseTokens.length >= 3 ? 3 : 2;
    const normalizedQuery = normalizeText(trimmed);
    const expandedTokens = expandQueryTokens(normalizedQuery, baseTokens);
    const routeBoostKeywords = currentPath
      ? (ROUTE_BOOST_KEYWORDS.find((r) => currentPath.includes(r.match))?.keywords ?? [])
      : [];

    const scored = chunks
      .filter((chunk) => this.isChunkAllowed(chunk.audience, isStudent))
      .map((chunk) => ({
        chunk,
        score: this.scoreChunk(chunk, normalizedQuery, expandedTokens, routeBoostKeywords),
      }))
      .filter((item) => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, maxResults);

    return scored.map(({ chunk, score }) => ({
      excerpt: chunk.content.length > 1200 ? `${chunk.content.slice(0, 1200)}...` : chunk.content,
      heading: chunk.heading,
      score,
      source: chunk.source,
    }));
  }

  private isChunkAllowed(audience: KnowledgeChunk['audience'], isStudent: boolean): boolean {
    if (audience === 'BOTH') {
      return true;
    }
    return isStudent ? audience === 'STUDENT' : audience === 'STAFF';
  }

  private scoreChunk(
    chunk: KnowledgeChunk,
    normalizedQuery: string,
    tokens: string[],
    routeBoostKeywords: string[] = [],
  ): number {
    const normalizedHeading = normalizeText(chunk.heading);
    const headingWords = new Set(normalizedHeading.split(/[^a-z0-9]+/).filter(Boolean));
    const bodyWords = new Set(chunk.normalizedSearchText.split(/[^a-z0-9]+/).filter(Boolean));
    let score = 0;

    if (normalizedQuery.length >= 4 && normalizedHeading.includes(normalizedQuery)) {
      score += 10;
    }

    for (let i = 0; i < tokens.length - 1; i++) {
      const bigram = `${tokens[i]} ${tokens[i + 1]}`;
      if (normalizedHeading.includes(bigram)) {
        score += 5;
      } else if (chunk.normalizedSearchText.includes(bigram)) {
        score += 2;
      }
    }

    for (const token of tokens) {
      if (headingWords.has(token)) {
        score += 3;
      } else if (bodyWords.has(token)) {
        score += 1;
      }
    }

    if (routeBoostKeywords.some((kw) => normalizedHeading.includes(kw))) {
      score += 2;
    }

    return score;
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
        ),
        ...splitMarkdownIntoChunks(config.staffGuide || '', 'system-config:staffGuide', 'STAFF'),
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
        allChunks.push(...splitMarkdownIntoChunks(content, fileName, audience));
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
