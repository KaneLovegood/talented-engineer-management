import type { ConfigService } from '@nestjs/config';

import type { AssistantProviderConfig } from '../system-config/assistant-config.defaults';
import { decryptAssistantSecret } from '../system-config/assistant-secret.util';
import { normalizeRagText } from './ai-rag-scorer';

interface SemanticConceptRule {
  expansion: string;
  pattern: RegExp;
}

const VIETNAMESE_SEMANTIC_CONCEPTS: SemanticConceptRule[] = [
  {
    expansion: 'tieu chi bat buoc dieu kien tien quyet ngoai ngu ielts toeic khong dat',
    pattern:
      /rot (tieng anh|ngoai ngu|mon)|thieu chung chi|chua co (ielts|toeic)|khong du ngoai ngu/,
  },
  {
    expansion: 'han chot nop ho so bo sung minh chung het han deadline',
    pattern: /cham han|tre han|qua han|sap het gio|deadline|han chot/,
  },
  {
    expansion: 'kho thanh tich ca nhan toi da 20 muc xoa khong lam mat minh chung ho so da nop',
    pattern: /xoa thanh tich|don kho|full kho|day kho|mat minh chung|mat bai nop/,
  },
  {
    expansion: 'cong bo danh sach lop cua toi xep lop chuyen lop kstn trung tuyen',
    pattern: /dau roi|trung tuyen.*xem lop|xem lop.*o dau|lop hoc o dau|vao lop nao/,
  },
  {
    expansion: 'hoan tac quyet dinh tham dinh cham diem yeu cau bo sung khoa so phe duyet',
    pattern: /cham nham|cham lai|sua quyet dinh|hoan tac|huy duyet/,
  },
  {
    expansion: 'dinh dang tep pdf png jpg jpeg dung luong toi da mb minh chung khong doi duoi',
    pattern: /anh mo|file loi|khong tai len duoc|upload loi|doi duoi|file word|file excel/,
  },
  {
    expansion:
      'chinh sach hoc bong khuyen khich tai nang phong lab nghien cuu quyen loi chuyen tiep',
    pattern: /hoc bong|uu dai|quyen loi|loi ich|duoc gi khi vao kstn/,
  },
  {
    expansion: 'tam dung nhan ho so giua chung van cham tiep ho so da nop',
    pattern: /tam ngung|dung nhan ho so|khoa nop ho so|dong som/,
  },
  {
    expansion: '3 phuong phap tinh diem theo bac tuyen tinh ma tran bo tieu chi phien ban',
    pattern: /cach tinh diem|tinh diem sao|thang diem|barem|cong thuc cham/,
  },
  {
    expansion: 'quy trinh 4 buoc trinh phe duyet phong dao tao ban giam hieu cong bo ket qua',
    pattern: /trinh duyet|phe duyet trung tuyen|ban giam hieu|phong dao tao/,
  },
];

export function expandColloquialVietnameseQuery(query: string): string {
  const normalized = normalizeRagText(query);
  const additions: string[] = [];
  for (const rule of VIETNAMESE_SEMANTIC_CONCEPTS) {
    if (rule.pattern.test(normalized)) {
      additions.push(rule.expansion);
    }
  }
  return additions.length > 0 ? `${query} ${additions.join(' ')}` : query;
}

export interface EmbeddingProviderTarget {
  apiKey?: string;
  baseUrl: string;
  key: string;
  model: string;
  provider: 'gemini' | 'openai-compatible' | 'ollama';
}

export function resolveEmbeddingProvider(
  configService: ConfigService,
  adminProviders?: AssistantProviderConfig[],
): EmbeddingProviderTarget | null {
  const secretSeed =
    configService.get<string>('AI_SECRET_ENCRYPTION_KEY') ||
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
        model: 'text-embedding-004',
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
      model: 'text-embedding-004',
      provider: 'gemini',
    };
  }

  const openrouterEnvKey = configService.get<string>('OPENROUTER_API_KEY')?.trim();
  if (openrouterEnvKey) {
    return {
      apiKey: openrouterEnvKey,
      baseUrl: 'https://openrouter.ai/api/v1',
      key: 'env-openrouter',
      model: 'openai/text-embedding-3-small',
      provider: 'openai-compatible',
    };
  }

  return null;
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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    if (target.provider === 'gemini') {
      const url = `${target.baseUrl}/models/${encodeURIComponent(target.model)}:batchEmbedContents`;
      const res = await fetch(url, {
        body: JSON.stringify({
          requests: texts.map((text) => ({
            content: { parts: [{ text: text.slice(0, 1200) }] },
            model: `models/${target.model}`,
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
      return null;
    }
    const data = (await res.json()) as {
      data?: Array<{ embedding?: number[]; index?: number }>;
    };
    const sorted = [...(data.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    const vectors = sorted.map((d) => d.embedding ?? []);
    return vectors.length === texts.length ? vectors : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function fuseBm25AndVectorRanks<T>(params: {
  bm25Ranked: Array<{ chunk: T; score: number }>;
  getChunkId: (chunk: T) => string;
  maxResults: number;
  vectorRanked: Array<{ chunk: T; score: number }>;
}): Array<{ chunk: T; score: number }> {
  const { bm25Ranked, getChunkId, maxResults, vectorRanked } = params;
  const K = 60;
  const fused = new Map<string, { chunk: T; score: number }>();

  bm25Ranked.forEach((item, rank) => {
    const id = getChunkId(item.chunk);
    const prev = fused.get(id);
    const contrib = 1 / (K + rank + 1);
    fused.set(id, { chunk: item.chunk, score: (prev?.score ?? 0) + contrib });
  });

  vectorRanked.forEach((item, rank) => {
    if (item.score < 0.38) {
      return;
    }
    const id = getChunkId(item.chunk);
    const prev = fused.get(id);
    const contrib = 1 / (K + rank + 1);
    fused.set(id, { chunk: item.chunk, score: (prev?.score ?? 0) + contrib });
  });

  return Array.from(fused.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map((entry) => ({
      chunk: entry.chunk,
      score: Math.round(entry.score * 1000) / 10,
    }));
}
