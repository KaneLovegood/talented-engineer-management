import { normalizeRagText } from './ai-rag-scorer';

export const LOCAL_EMBEDDING_DIMENSIONS = 256;
export const LOCAL_EMBEDDING_MODEL = 'local-chargram-v1';

export async function fetchOllamaEmbeddings(
  baseUrl: string,
  model: string,
  texts: string[],
  signal: AbortSignal,
): Promise<{ status?: number; vectors: number[][] | null }> {
  const res = await fetch(`${baseUrl}/api/embed`, {
    body: JSON.stringify({ input: texts.map((t) => t.slice(0, 1200)), model }),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
    signal,
  });
  if (!res.ok) {
    return { status: res.status, vectors: null };
  }
  const data = (await res.json()) as { embeddings?: number[][] };
  const vectors = data.embeddings ?? [];
  return { vectors: vectors.length === texts.length ? vectors : null };
}

/**
 * Signed feature-hashing vector over Vietnamese accent-folded unigrams, bigrams,
 * and character 4-grams. Runs entirely in-process (sub-millisecond, zero API
 * keys, never evicts the local Ollama chat model).
 *
 * This is a lexical/fuzzy vector representation rather than a neural transformer
 * embedding; setting GEMINI_API_KEY, OPENROUTER_API_KEY, or OLLAMA_EMBEDDING_MODEL
 * upgrades retrieval to neural embeddings automatically.
 */
function fnv1a32(input: string, seed = 0x811c9dc5): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function addFeature(vec: number[], feature: string, weight: number): void {
  const bucket = fnv1a32(feature) % LOCAL_EMBEDDING_DIMENSIONS;
  const sign = (fnv1a32(feature, 0x9e3779b9) & 1) === 0 ? 1 : -1;
  vec[bucket] += sign * weight;
}

const LOCAL_STOP_WORDS = new Set(
  'la gi nhu the nao o dau khi va cua cho voi trong duoc khong co can lam sao de em toi ban minh anh chi ai ten xin chao giup he thong cac mot nay do'.split(
    ' ',
  ),
);

export function computeLocalEmbedding(text: string): number[] {
  const normalized = normalizeRagText(text);
  const tokens = normalized
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !LOCAL_STOP_WORDS.has(token))
    .slice(0, 240);

  if (tokens.length === 0) {
    return [];
  }

  const vec = new Array<number>(LOCAL_EMBEDDING_DIMENSIONS).fill(0);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    addFeature(vec, `u:${token}`, 2.0);
    if (i + 1 < tokens.length) {
      addFeature(vec, `b:${token}_${tokens[i + 1]}`, 1.5);
    }
    if (token.length >= 4) {
      const limit = Math.min(token.length - 4, 8);
      for (let j = 0; j <= limit; j++) {
        addFeature(vec, `c:${token.slice(j, j + 4)}`, 0.5);
      }
    }
  }

  let normSq = 0;
  for (let i = 0; i < vec.length; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) {
    return [];
  }
  return vec.map((value) => Math.round((value / norm) * 1e6) / 1e6);
}
