import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import type { AssistantProviderConfig } from '../system-config/assistant-config.defaults';
import { decryptAssistantSecret } from '../system-config/assistant-secret.util';
import {
  computeLocalEmbedding,
  fetchOllamaEmbeddings,
  LOCAL_EMBEDDING_MODEL,
} from './ai-local-embedding.helper';
import { isValidOpenRouterApiKey } from './ai-provider-config.helper';
import { normalizeRagText } from './ai-rag-scorer';

const embeddingLogger = new Logger('AiEmbedding');

interface SemanticConceptRule {
  expansion: string;
  pattern: RegExp;
}

const VIETNAMESE_SEMANTIC_CONCEPTS: SemanticConceptRule[] = [
  {
    expansion: 'tieu chi bat buoc dieu kien tien quyet ngoai ngu ielts toeic khong dat',
    pattern:
      /rot (tieng anh|ngoai ngu|mon)|thieu chung chi|chua co (ielts|toeic)|khong du (ngoai ngu|dieu kien)|khong dat (ngoai ngu|tieng anh)/,
  },
  {
    expansion: 'han chot nop ho so bo sung minh chung het han deadline lich moc thoi gian',
    pattern: /cham han|tre han|qua han|sap het gio|het han|deadline|han chot/,
  },
  {
    expansion: 'kho thanh tich ca nhan toi da 20 muc xoa khong lam mat minh chung ho so da nop',
    pattern:
      /xoa thanh tich|don (bot )?kho|full kho|day (20|kho)|mat minh chung|mat bai nop|xoa muc trong kho/,
  },
  {
    expansion:
      'cong bo danh sach lop cua toi xep lop chuyen lop xep sinh vien kstn trung tuyen thanh vien',
    pattern:
      /dau (kstn )?roi|trung tuyen.*(xem|thay|co) lop|xem lop.*o dau|lop hoc o dau|vao lop nao|chua thay lop/,
  },
  {
    expansion: 'hoan tac quyet dinh tham dinh cham diem ly do khoa so phe duyet nhat ky kiem tra',
    pattern: /cham nham|duyet nham|tu choi nham|cham lai|sua quyet dinh|hoan tac|huy duyet/,
  },
  {
    expansion: 'dinh dang tep pdf png jpg jpeg dung luong toi da 10 mb minh chung khong doi duoi',
    pattern:
      /anh mo|file loi|tep loi|khong tai len duoc|upload loi|doi duoi|file word|file excel|duoi file|dung luong.*(bao nhieu|toi da)/,
  },
  {
    expansion:
      'chinh sach hoc bong khuyen khich tai nang phong lab nghien cuu quyen loi chuyen tiep',
    pattern: /hoc bong|uu dai|quyen loi|loi ich|duoc gi khi vao kstn/,
  },
  {
    expansion: 'tam dung nhan ho so giua chung dot xet duyet van cham diem tiep ho so da nop',
    pattern: /tam ngung|tam dung|dung nhan ho so|khoa nop ho so|dong som/,
  },
  {
    expansion:
      '3 phuong phap tinh diem tu dong theo bac nguong tuyen tinh ma tran bo tieu chi phien ban',
    pattern:
      /cach tinh diem|tinh diem (sao|the nao|tu dong)|thang diem|barem|cong thuc cham|phuong phap tinh diem/,
  },
  {
    expansion:
      'quy trinh 4 buoc lap danh sach de xuat trinh phe duyet phong dao tao ban giam hieu cong bo ket qua trung tuyen',
    pattern:
      /trinh duyet|phe duyet trung tuyen|ban giam hieu|phong dao tao|de xuat trung tuyen|cong bo ket qua/,
  },
  {
    expansion:
      'luu nhap ban nhap tach biet chua bam nop lai ho so giang vien khong thay khong lam mat du lieu',
    pattern:
      /luu nhap|chua (bam |nhan )?nop( lai)?|quen (bam |nhan )?nop( lai)?|sua ban nhap|ban nhap.*(giang vien|thay|mat du lieu)/,
  },
  {
    expansion:
      'khong thay dot xet tuyen tu dong loc nganh khoa tuyen sinh thong bao dieu phoi vien',
    pattern: /khong thay dot|chua thay dot|dot.*trong( tron)?|khong co dot|mat dot xet tuyen/,
  },
  {
    expansion:
      'nhan tin 1 1 dieu phoi vien phu trach chuong trinh khung tin nhan lien he huong dan zalo email khoa',
    pattern:
      /nhan tin|khung tin nhan|chat.*(giang vien|dieu phoi)|lien he.*(giang vien|dieu phoi)|chua co nguoi phu trach|chua co dieu phoi/,
  },
  {
    expansion:
      'quen mat khau doi mat khau trang ca nhan ma xac thuc otp email sinh vien iuh spam dang ky mssv',
    pattern:
      /quen (pass|mat khau|mk)|khong nhan duoc (otp|mail|email)|chua nhan.*(otp|mail)|ma otp|dang ky tai khoan|doi (pass|mat khau|mk)/,
  },
  {
    expansion:
      'sua bo tieu chi danh gia khoa rieng phien ban dot cu khong lam sai lech diem ket qua lich su',
    pattern:
      /sua (bo )?tieu chi|doi tieu chi|cap nhat tieu chi|phien ban tieu chi|dot cu.*(thay doi|sai lech|anh huong)/,
  },
  {
    expansion:
      'nghiep vu mo dot dang dien ra tham dinh cham diem duyet ho so danh sach ho so sinh vien khong tao dot moi',
    pattern:
      /vao dau.*cham|cach cham bai|cham bai.*(o dau|the nao|tao dot)|cham (diem )?ho so|duyet ho so|mo dot.*(cham|duyet)|co can.*tao dot moi|khong tao dot moi/,
  },
  {
    expansion:
      'tao lop kstn xep sinh vien trung tuyen chuyen sinh vien giua cac lop cong bo danh sach lop cua toi',
    pattern: /chuyen lop|doi lop|xep lop|cong bo (danh sach )?lop|si so lop|ban cung lop/,
  },
  {
    expansion: 'tiep nhan ho so giay da nhan ho so giay xac nhan truc tiep tren ho so tham dinh',
    pattern: /ho so giay|ban cung|nop (truc tiep|ban giay)|xac nhan.*giay/,
  },
  {
    expansion:
      'thu vien mau bieu mau mau don dang ky xet tuyen mau ke hoach hoc tap mau tieu chi chuan tao mau moi',
    pattern: /thu vien mau|ke hoach hoc tap|mau don|mau bieu|bieu mau chuan|tieu chi chuan/,
  },
  {
    expansion:
      'phan cong can bo phu trach can bo xet duyet cham duyet chia khoi luong theo doi tien do cham',
    pattern: /phan cong (cham|duyet|can bo|giang vien)|chia (ho so|viec cham)|nguoi cham/,
  },
  {
    expansion:
      'thanh tien ich ca nhan ben phai companion panel lich calendar ghi chu notes nhiem vu tasks tin nhan lien he',
    pattern:
      /companion panel|thanh tien ich|ghi chu|\bnotes?\b|nhiem vu|\btasks?\b|viec can lam|lich ca nhan|calendar/,
  },
  {
    expansion:
      'cau hinh thong tin he thong 4 tab don vi nhan dien quy dinh van hanh may chu email smtp tai lieu huong dan',
    pattern: /smtp|gui mail|may chu email|4 tab|thong tin he thong|che do bao tri|bieu ngu/,
  },
  {
    expansion:
      'tuy chinh giao dien sang toi mau sac quan ly seo chia se mang xa hoi cau hinh huan luyen tro ly ao kho tai lieu tri thuc dong cam nang',
    pattern:
      /dark mode|che do toi|sang toi|giao dien|doi mau|co chu|\bseo\b|open graph|sitemap|huan luyen (bot|tro ly)|tri thuc dong|cam nang/,
  },
  {
    expansion:
      'kiem soat vai tro role phan quyen pham vi don vi nguoi phu trach chuong trinh chu nhiem nganh giao vu khoa lanh dao khoa phong dao tao ban giam hieu quan tri he thong sinh vien cau hinh vai tro ma tran quyen han',
    pattern:
      /khong thay.*(khoa|nganh) khac|pham vi (khoa|nganh|don vi)|\b(?:role|roles)\b|vai tro|tac nhan|phan quyen|ma tran quyen/,
  },
  {
    expansion:
      'trang thai yeu cau bo sung minh chung chinh sua ho so nhan xet giang vien tai lai tep nop lai truoc han chot',
    pattern: /yeu cau bo sung|bi tra ve|tra ho so|bo sung minh chung|nop lai ho so/,
  },
];

export function extractColloquialSemanticTerms(query: string): string {
  const normalized = normalizeRagText(query);
  const additions: string[] = [];
  for (const rule of VIETNAMESE_SEMANTIC_CONCEPTS) {
    if (rule.pattern.test(normalized)) {
      additions.push(rule.expansion);
    }
  }
  return additions.join(' ');
}

export function expandColloquialVietnameseQuery(query: string): string {
  const semanticTerms = extractColloquialSemanticTerms(query);
  return semanticTerms ? `${query} ${semanticTerms}` : query;
}

export interface EmbeddingProviderTarget {
  apiKey?: string;
  baseUrl: string;
  key: string;
  model: string;
  provider: 'gemini' | 'openai-compatible' | 'ollama' | 'local';
}

export const LOCAL_EMBEDDING_TARGET: EmbeddingProviderTarget = {
  baseUrl: 'local://in-process',
  key: LOCAL_EMBEDDING_MODEL,
  model: LOCAL_EMBEDDING_MODEL,
  provider: 'local',
};

export function resolveEmbeddingProvider(
  configService: ConfigService,
  adminProviders?: AssistantProviderConfig[],
): EmbeddingProviderTarget | null {
  const secretSeed =
    configService.get<string>('AI_SECRET_ENCRYPTION_KEY') ??
    configService.get<string>('JWT_SECRET');

  const enabledAdmin = [...(adminProviders ?? [])]
    .filter((p) => p.enabled)
    .sort((a, b) => (a.priority ?? 1) - (b.priority ?? 1));

  for (const item of enabledAdmin) {
    const key = decryptAssistantSecret(item.apiKey, secretSeed);
    if (item.provider === 'gemini' && key) {
      return {
        apiKey: key,
        baseUrl: item.baseUrl.replace(/\/+$/, ''),
        key: `admin-gemini:${item.id}`,
        model: 'gemini-embedding-001',
        provider: 'gemini',
      };
    }
    if ((item.provider === 'openrouter' || item.provider === 'openai-compatible') && key) {
      return {
        apiKey: key,
        baseUrl: item.baseUrl.replace(/\/+$/, ''),
        key: `admin-openai:${item.id}`,
        model:
          item.provider === 'openrouter'
            ? 'openai/text-embedding-3-small'
            : 'text-embedding-3-small',
        provider: 'openai-compatible',
      };
    }
  }

  const geminiEnvKey = configService.get<string>('GEMINI_API_KEY')?.trim();
  if (geminiEnvKey) {
    return {
      apiKey: geminiEnvKey,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      key: 'env-gemini',
      model: 'gemini-embedding-001',
      provider: 'gemini',
    };
  }

  const openrouterEnvKey = configService.get<string>('OPENROUTER_API_KEY')?.trim();
  if (isValidOpenRouterApiKey(openrouterEnvKey)) {
    return {
      apiKey: openrouterEnvKey,
      baseUrl: 'https://openrouter.ai/api/v1',
      key: 'env-openrouter',
      model: 'openai/text-embedding-3-small',
      provider: 'openai-compatible',
    };
  }

  const ollamaBaseUrl = configService.get<string>('OLLAMA_BASE_URL')?.trim();
  const ollamaEmbedModel = configService.get<string>('OLLAMA_EMBEDDING_MODEL')?.trim();
  if (ollamaBaseUrl && ollamaEmbedModel) {
    return {
      baseUrl: ollamaBaseUrl.replace(/\/+$/, ''),
      key: 'env-ollama',
      model: ollamaEmbedModel,
      provider: 'ollama',
    };
  }

  return null;
}

export function resolveEmbeddingTargetWithLocalFallback(
  configService: ConfigService,
  adminProviders?: AssistantProviderConfig[],
): EmbeddingProviderTarget | null {
  const configured = resolveEmbeddingProvider(configService, adminProviders);
  if (configured) {
    return configured;
  }
  if (configService.get<string>('AI_LOCAL_VECTOR_ENABLED') === 'false') {
    return null;
  }
  return LOCAL_EMBEDDING_TARGET;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export async function embedTextsBatch(
  target: EmbeddingProviderTarget,
  texts: string[],
  timeoutMs = 7_000,
): Promise<number[][] | null> {
  if (texts.length === 0) {
    return [];
  }
  if (target.provider === 'local') {
    const vectors = texts.map((t) => computeLocalEmbedding(expandColloquialVietnameseQuery(t)));
    return vectors.every((v) => v.length > 0) ? vectors : null;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  try {
    if (target.provider === 'ollama') {
      const { status, vectors } = await fetchOllamaEmbeddings(
        target.baseUrl,
        target.model,
        texts,
        controller.signal,
      );
      if (!vectors && status !== undefined) {
        embeddingLogger.warn(`Embedding HTTP ${status} (ollama/${target.model})`);
      }
      return vectors;
    }
    if (target.provider === 'gemini') {
      const url = `${target.baseUrl}/models/${encodeURIComponent(target.model)}:batchEmbedContents`;
      const res = await fetch(url, {
        body: JSON.stringify({
          requests: texts.map((text) => ({
            content: { parts: [{ text: text.slice(0, 1200) }] },
            model: `models/${target.model}`,
            outputDimensionality: 768,
          })),
        }),
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': target.apiKey ?? '',
        },
        method: 'POST',
        signal: controller.signal,
      });
      if (!res.ok) {
        embeddingLogger.warn(`Embedding HTTP ${res.status} (${target.provider}/${target.model})`);
        return null;
      }
      const data = (await res.json()) as { embeddings?: Array<{ values?: number[] }> };
      const vectors = (data.embeddings ?? []).map((e) => e.values ?? []);
      return vectors.length === texts.length ? vectors : null;
    }

    const base = target.baseUrl.endsWith('/v1') ? target.baseUrl : `${target.baseUrl}/v1`;
    const res = await fetch(`${base}/embeddings`, {
      body: JSON.stringify({
        input: texts.map((t) => t.slice(0, 1200)),
        model: target.model,
      }),
      headers: {
        Authorization: `Bearer ${target.apiKey ?? ''}`,
        'Content-Type': 'application/json',
      },
      method: 'POST',
      signal: controller.signal,
    });
    if (!res.ok) {
      embeddingLogger.warn(`Embedding HTTP ${res.status} (${target.provider}/${target.model})`);
      return null;
    }
    const data = (await res.json()) as {
      data?: Array<{ embedding?: number[]; index?: number }>;
    };
    const sorted = [...(data.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    const vectors = sorted.map((d) => d.embedding ?? []);
    return vectors.length === texts.length ? vectors : null;
  } catch (error) {
    const label = error instanceof Error ? error.name : 'UnknownError';
    embeddingLogger.warn(`Embedding request failed (${target.provider}/${target.model}): ${label}`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const FUSED_CROSS_SECTION_COMPETITIVE_RATIO = 0.72;

function hasCompetitiveFusedAlternative<T>(params: {
  fromIndex: number;
  getDedupKey?: (chunk: T) => string;
  getSectionKey: (chunk: T) => string;
  maxPerSection: number;
  minScore: number;
  sectionCounts: Map<string, number>;
  sectionKey: string;
  seenDedupKeys: Set<string>;
  sorted: Array<{ chunk: T; score: number }>;
}): boolean {
  const { fromIndex, getDedupKey, getSectionKey, maxPerSection, minScore, sectionCounts } = params;
  const { sectionKey, seenDedupKeys, sorted } = params;
  for (let i = fromIndex; i < sorted.length; i++) {
    const other = sorted[i];
    if (other.score < minScore) {
      return false;
    }
    const otherDedup = getDedupKey?.(other.chunk);
    if (otherDedup !== undefined && seenDedupKeys.has(otherDedup)) {
      continue;
    }
    const otherSection = getSectionKey(other.chunk);
    if (otherSection !== sectionKey && (sectionCounts.get(otherSection) ?? 0) < maxPerSection) {
      return true;
    }
  }
  return false;
}

function selectDedupedFusedEntries<T>(params: {
  getDedupKey?: (chunk: T) => string;
  getSectionKey?: (chunk: T) => string;
  maxPerSection: number;
  maxResults: number;
  sorted: Array<{ chunk: T; score: number }>;
}): Array<{ chunk: T; score: number }> {
  const { getDedupKey, getSectionKey, maxPerSection, maxResults, sorted } = params;
  const selected: Array<{ chunk: T; score: number }> = [];
  const deferred: Array<{ chunk: T; score: number }> = [];
  const seenDedupKeys = new Set<string>();
  const sectionCounts = new Map<string, number>();

  const isDup = (dedupKey?: string) => dedupKey !== undefined && seenDedupKeys.has(dedupKey);
  const accept = (entry: { chunk: T; score: number }, dedupKey?: string, sectionKey?: string) => {
    if (dedupKey !== undefined) {
      seenDedupKeys.add(dedupKey);
    }
    if (sectionKey !== undefined) {
      sectionCounts.set(sectionKey, (sectionCounts.get(sectionKey) ?? 0) + 1);
    }
    selected.push({ chunk: entry.chunk, score: Math.round(entry.score * 1000) / 10 });
  };

  for (let idx = 0; idx < sorted.length && selected.length < maxResults; idx++) {
    const entry = sorted[idx];
    const dedupKey = getDedupKey?.(entry.chunk);
    if (isDup(dedupKey)) {
      continue;
    }
    const sectionKey = getSectionKey?.(entry.chunk);
    const shouldDefer = Boolean(
      getSectionKey &&
      sectionKey !== undefined &&
      (sectionCounts.get(sectionKey) ?? 0) >= maxPerSection &&
      hasCompetitiveFusedAlternative({
        fromIndex: idx + 1,
        getDedupKey,
        getSectionKey,
        maxPerSection,
        minScore: entry.score * FUSED_CROSS_SECTION_COMPETITIVE_RATIO,
        sectionCounts,
        sectionKey,
        seenDedupKeys,
        sorted,
      }),
    );
    if (shouldDefer) {
      deferred.push(entry);
      continue;
    }
    accept(entry, dedupKey, sectionKey);
  }

  for (let idx = 0; idx < deferred.length && selected.length < maxResults; idx++) {
    const entry = deferred[idx];
    const dedupKey = getDedupKey?.(entry.chunk);
    if (!isDup(dedupKey)) {
      accept(entry, dedupKey, getSectionKey?.(entry.chunk));
    }
  }

  return selected;
}

export function fuseBm25AndVectorRanks<T>(params: {
  bm25Ranked: Array<{ chunk: T; score: number }>;
  getChunkId: (chunk: T) => string;
  getDedupKey?: (chunk: T) => string;
  getSectionKey?: (chunk: T) => string;
  maxPerSection?: number;
  maxResults: number;
  vectorRanked: Array<{ chunk: T; score: number }>;
  vectorWeight?: number;
}): Array<{ chunk: T; score: number }> {
  const {
    bm25Ranked,
    getChunkId,
    getDedupKey,
    getSectionKey,
    maxPerSection = 2,
    maxResults,
    vectorRanked,
    vectorWeight = 1,
  } = params;
  const K = 60;
  const fused = new Map<string, { chunk: T; score: number }>();

  bm25Ranked.forEach((item, rank) => {
    const id = getChunkId(item.chunk);
    const prev = fused.get(id);
    fused.set(id, { chunk: item.chunk, score: (prev?.score ?? 0) + 1 / (K + rank + 1) });
  });

  vectorRanked.forEach((item, rank) => {
    if (item.score < 0.38) {
      return;
    }
    const id = getChunkId(item.chunk);
    const prev = fused.get(id);
    fused.set(id, {
      chunk: item.chunk,
      score: (prev?.score ?? 0) + vectorWeight / (K + rank + 1),
    });
  });

  const sorted = Array.from(fused.values()).sort((a, b) => b.score - a.score);
  return selectDedupedFusedEntries({
    getDedupKey,
    getSectionKey,
    maxPerSection,
    maxResults,
    sorted,
  });
}
