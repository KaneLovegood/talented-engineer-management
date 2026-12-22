export interface ScorableKnowledgeChunk {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  content: string;
  heading: string;
  normalizedSearchText: string;
  priority?: number;
  source: string;
}

export interface ScoredChunkResult {
  chunk: ScorableKnowledgeChunk;
  score: number;
}

const STOP_WORDS = new Set(
  'la gi nhu the nao o dau khi va cua cho voi trong duoc khong co can lam sao de em toi ban minh anh chi ai ten xin chao giup he thong'.split(
    ' ',
  ),
);

const SYNONYM_MAP: Record<string, string[]> = {
  'ban nhap': ['luu nhap', 'chua nop', 'nop lai', 'chinh sua', 'tach biet'],
  'bao tri': ['tam ngung', 'khoa he thong', 'maintenance'],
  banner: ['bieu ngu', 'thong bao toan he thong'],
  bgh: ['ban giam hieu', 'hieu truong', 'phe duyet'],
  'bo sung': ['sua', 'thieu', 'minh chung', 'cap nhat', 'nop lai'],
  'cham diem': ['tieu chi', 'tham dinh', 'danh gia', 'thang diem', 'barem', 'cham tay'],
  'dang ky': ['nop ho so', 'xet tuyen', 'ung tuyen', 'tai khoan', 'otp'],
  dot: ['chu ky', 'xet tuyen', 'xet duyet', 'vong'],
  duyet: ['tham dinh', 'xet duyet', 'phe duyet', 'cham diem'],
  gpa: ['diem trung binh', 'tich luy', 'tuyen tinh', 'dieu kien san', 'tieu chi'],
  gv: ['giang vien', 'can bo', 'dieu phoi vien', 'nguoi phu trach'],
  'ho so': ['ung tuyen', 'minh chung', 'thanh tich', 'don'],
  'hoan tac': ['cham nham', 'duyet nham', 'sua quyet dinh', 'khoa so', 'ly do'],
  ielts: ['ngoai ngu', 'tieng anh', 'toeic', 'chung chi', 'theo bac'],
  kstn: ['ky su tai nang'],
  lich: ['deadline', 'han nop', 'moc thoi gian', 'su kien', 'calendar'],
  lop: ['xep lop', 'chuong trinh', 'danh sach', 'thanh vien', 'cong bo'],
  'luu nhap': ['ban nhap', 'chua nop', 'nop lai', 'chinh sua', 'tach biet'],
  'mat khau': ['doi mat khau', 'quen mat khau', 'trang ca nhan', 'otp'],
  'minh chung': ['tai lieu', 'file', 'tep', 'dinh kem', 'thanh tich'],
  nckh: ['nghien cuu khoa hoc', 'giai thuong', 'hoc thuat', 'thanh tich'],
  'nhiem vu': ['task', 'viec can lam', 'nhac viec', 'tien ich'],
  otp: ['ma xac thuc', 'email', 'quen mat khau', 'dang ky', 'spam'],
  pdt: ['phong dao tao', 'phe duyet'],
  'phan cong': ['can bo', 'cham duyet', 'nguoi cham', 'dieu phoi vien'],
  'phe duyet': ['trinh duyet', 'trung tuyen', 'xet duyet', 'ban giam hieu', 'phong dao tao'],
  role: ['vai tro', 'phan quyen', 'quyen han', 'tac nhan'],
  roles: ['vai tro', 'phan quyen', 'quyen han', 'tac nhan'],
  smtp: ['email', 'may chu', 'gui thu', 'otp', 'thong tin he thong'],
  sv: ['sinh vien', 'ung vien'],
  'thu vien mau': ['bieu mau', 'ke hoach hoc tap', 'tieu chi chuan', 'don dang ky'],
  'tieu chi': ['bo tieu chi', 'phien ban', 'thang diem', 'tinh diem', 'dieu kien san'],
  'tinh diem': ['tuyen tinh', 'ma tran', 'theo bac', 'uoc tinh', 'thang diem'],
  'tro ly': ['ai', 'chatbot', 'tri thuc', 'chi duong'],
};

const ROUTE_BOOST_KEYWORDS: Array<{ keywords: string[]; match: string }> = [
  { keywords: ['cham diem', 'tieu chi', 'tham dinh', 'tuyen tinh', 'ma tran'], match: '/scoring' },
  { keywords: ['dot', 'xet tuyen', 'ho so', 'phe duyet'], match: '/admission-cycles' },
  { keywords: ['dot', 'xet tuyen', 'nop ho so', 'tieu chi'], match: '/cycles' },
  { keywords: ['thanh tich', 'minh chung', 'khai bao', '20 muc'], match: '/achievements' },
  { keywords: ['chuong trinh', 'lop', 'xep lop', 'cong bo'], match: '/programs' },
  { keywords: ['lop', 'lop cua toi', 'cong bo', 'thanh vien'], match: '/my-class' },
  { keywords: ['bieu mau', 'thu vien mau', 'tieu chi', 'template'], match: '/templates' },
  { keywords: ['ho so', 'bo sung', 'nop', 'nop lai'], match: '/applications' },
  { keywords: ['lich', 'su kien', 'moc', 'han nop'], match: '/calendar' },
  { keywords: ['phan cong', 'can bo', 'nguoi cham'], match: '/reviewer-assignments' },
  { keywords: ['trung tuyen', 'phe duyet', 'ban giam hieu'], match: '/final-results' },
  { keywords: ['trang ca nhan', 'doi mat khau', 'anh dai dien'], match: '/profile' },
  { keywords: ['tro ly', 'tri thuc', 'cau hinh'], match: '/system-config/assistant' },
  { keywords: ['smtp', 'thong tin he thong', 'cam nang'], match: '/system-config' },
];

const BM25_K1 = 1.4;
const BM25_B = 0.75;
const MAX_CHUNKS_PER_SECTION = 2;
const CROSS_SECTION_COMPETITIVE_RATIO = 0.72;
const CONTENT_OVERLAP_JACCARD_THRESHOLD = 0.78;
const MIN_TOKENS_FOR_OVERLAP_DEDUP = 12;

type QueryTokenKind = 'base' | 'semantic' | 'synonym';

interface WeightedQueryToken {
  kind: QueryTokenKind;
  token: string;
}

interface InternalScoredChunk extends ScoredChunkResult {
  headingKey: string;
  sectionKey: string;
  tokenSet: Set<string>;
}

export function normalizeRagText(input: string): string {
  return input
    .replaceAll(/[Đđ]/g, 'd')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function tokenizeRagQuery(normalized: string): string[] {
  return normalized.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function buildChunkDedupKey(heading: string): string {
  const leaf = heading.split(/\s*[—–]\s*/).at(-1) ?? heading;
  const cleaned = normalizeRagText(leaf)
    .replace(/^\d+(?:\.\d+)*\s*[:.)-]?\s*/, '')
    .replace(/^(?:cau\s+)?hoi\s*:?\s*/, '')
    .replace(/^\d+(?:\.\d+)*\s*[:.)-]?\s*/, '')
    .replaceAll(/[^a-z0-9]+/g, ' ')
    .trim();
  if (cleaned) {
    return cleaned;
  }
  return normalizeRagText(heading)
    .replaceAll(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function extractChunkSectionPrefix(source: string, heading: string): string {
  const [sectionHeading] = heading.split(/\s*[—–]\s*/);
  const raw = sectionHeading.trim() ? sectionHeading : heading;
  return `${source}::${normalizeRagText(raw)
    .replaceAll(/[^a-z0-9]+/g, ' ')
    .trim()}`;
}

function appendUniqueTokens(
  target: WeightedQueryToken[],
  seen: Set<string>,
  candidates: string[],
  kind: QueryTokenKind,
): void {
  for (const token of candidates) {
    if (token.length >= 2 && !seen.has(token)) {
      seen.add(token);
      target.push({ kind, token });
    }
  }
}

function buildWeightedQueryTokens(
  normalizedQuery: string,
  baseTokens: string[],
  semanticTerms?: string,
): WeightedQueryToken[] {
  const seen = new Set<string>();
  const tokens: WeightedQueryToken[] = [];
  appendUniqueTokens(tokens, seen, baseTokens, 'base');

  if (semanticTerms?.trim()) {
    appendUniqueTokens(tokens, seen, tokenizeRagQuery(normalizeRagText(semanticTerms)), 'semantic');
  }

  const baseTokenSet = new Set(baseTokens);
  for (const [phrase, synonyms] of Object.entries(SYNONYM_MAP)) {
    const matched = phrase.includes(' ')
      ? normalizedQuery.includes(phrase)
      : baseTokenSet.has(phrase);
    if (matched) {
      const parts = synonyms.flatMap((syn) => syn.split(' '));
      appendUniqueTokens(tokens, seen, parts, 'synonym');
    }
  }

  return tokens;
}

function isWithinEditDistanceOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) {
    return false;
  }
  if (a === b) {
    return true;
  }
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) {
      return false;
    }
    i += a.length >= b.length ? 1 : 0;
    j += b.length >= a.length ? 1 : 0;
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

const TOKEN_WEIGHT: Record<QueryTokenKind, number> = { base: 1.0, semantic: 0.65, synonym: 0.45 };
const HEADING_WEIGHT: Record<QueryTokenKind, number> = {
  base: 1.65,
  semantic: 0.95,
  synonym: 0.55,
};

function findTermFrequency(
  token: string,
  kind: QueryTokenKind,
  termFreq: Map<string, number>,
  bodyUniqueWords: string[],
): { fuzzyFactor: number; tf: number } {
  const directTf = termFreq.get(token) ?? 0;
  if (directTf > 0 || kind !== 'base' || token.length < 5) {
    return { fuzzyFactor: 1, tf: directTf };
  }
  const fuzzyMatch = bodyUniqueWords.find((w) => isWithinEditDistanceOne(token, w));
  return fuzzyMatch
    ? { fuzzyFactor: 0.65, tf: termFreq.get(fuzzyMatch) ?? 0 }
    : { fuzzyFactor: 1, tf: 0 };
}

interface QueryScoreContext {
  avgDocLength: number;
  baseTokens: string[];
  idf: (token: string) => number;
  normalizedQuery: string;
  routeBoostKeywords: string[];
  weightedTokens: WeightedQueryToken[];
}

function computeNgramBonus(
  baseTokens: string[],
  n: number,
  heading: string,
  body: string,
  [headingBonus, bodyBonus]: [number, number],
): number {
  let bonus = 0;
  for (let i = 0; i <= baseTokens.length - n; i++) {
    const gram = baseTokens.slice(i, i + n).join(' ');
    if (heading.includes(gram)) {
      bonus += headingBonus;
    } else if (body.includes(gram)) {
      bonus += bodyBonus;
    }
  }
  return bonus;
}

function computePhraseAndCoverageBonus(
  ctx: QueryScoreContext,
  chunk: ScorableKnowledgeChunk,
  normalizedHeading: string,
  headingWordsCount: number,
  baseHeadingHits: number,
): number {
  const { baseTokens, normalizedQuery } = ctx;
  const searchText = chunk.normalizedSearchText;
  let bonus = 0;

  if (normalizedQuery.length >= 4 && normalizedHeading.includes(normalizedQuery)) {
    bonus += 9.0;
  } else if (normalizedQuery.length >= 6 && searchText.includes(normalizedQuery)) {
    bonus += 4.5;
  }

  if (baseHeadingHits >= 2 || (baseTokens.length <= 2 && baseHeadingHits >= 1)) {
    const queryCoverage = baseHeadingHits / Math.max(1, baseTokens.length);
    const headingCoverage = baseHeadingHits / Math.max(2, headingWordsCount);
    bonus += ((queryCoverage + headingCoverage) / 2) * 3.6;
  }

  return (
    bonus +
    computeNgramBonus(baseTokens, 3, normalizedHeading, searchText, [6.0, 3.0]) +
    computeNgramBonus(baseTokens, 2, normalizedHeading, searchText, [4.5, 2.0])
  );
}

function computeTokenMatchTotals(
  ctx: QueryScoreContext,
  docLen: number,
  termFreq: Map<string, number>,
  headingWords: Set<string>,
  bodyUniqueWords: string[],
) {
  let bm25Score = 0;
  let exactBaseHits = 0;
  let semanticHits = 0;
  let baseHeadingHits = 0;

  for (const { kind, token } of ctx.weightedTokens) {
    const { fuzzyFactor, tf } = findTermFrequency(token, kind, termFreq, bodyUniqueWords);
    const tokenIdf = ctx.idf(token);
    if (tf > 0) {
      exactBaseHits += kind === 'base' ? 1 : 0;
      semanticHits += kind === 'semantic' ? 1 : 0;
      const denom = tf + BM25_K1 * (1 - BM25_B + (BM25_B * docLen) / ctx.avgDocLength);
      bm25Score += tokenIdf * ((tf * (BM25_K1 + 1)) / denom) * TOKEN_WEIGHT[kind] * fuzzyFactor;
    }
    if (headingWords.has(token)) {
      baseHeadingHits += kind === 'base' ? 1 : 0;
      bm25Score += Math.max(0.6, tokenIdf) * HEADING_WEIGHT[kind];
    }
  }

  return { baseHeadingHits, bm25Score, exactBaseHits, semanticHits };
}

function scoreSingleChunk(
  ctx: QueryScoreContext,
  chunk: ScorableKnowledgeChunk,
  docTokens: string[],
): InternalScoredChunk | null {
  const docLen = Math.max(1, docTokens.length);
  const termFreq = new Map<string, number>();
  for (const t of docTokens) {
    termFreq.set(t, (termFreq.get(t) ?? 0) + 1);
  }

  const normalizedHeading = normalizeRagText(chunk.heading);
  const headingWords = new Set(normalizedHeading.split(/[^a-z0-9]+/).filter(Boolean));
  const bodyUniqueWords = Array.from(termFreq.keys());
  const totals = computeTokenMatchTotals(ctx, docLen, termFreq, headingWords, bodyUniqueWords);

  if (totals.exactBaseHits === 0 && totals.semanticHits < 2) {
    return null;
  }

  let bm25Score =
    totals.bm25Score +
    computePhraseAndCoverageBonus(
      ctx,
      chunk,
      normalizedHeading,
      headingWords.size,
      totals.baseHeadingHits,
    );
  if (ctx.routeBoostKeywords.some((kw) => normalizedHeading.includes(kw))) {
    bm25Score += 1.6;
  }

  const finalScore = Math.round(bm25Score * (chunk.priority ?? 1) * 100) / 100;
  const minBaseRequired = ctx.baseTokens.length >= 3 ? 2 : 1;
  const minScore = totals.exactBaseHits >= minBaseRequired || totals.semanticHits >= 2 ? 2.2 : 3.2;
  if (finalScore < minScore) {
    return null;
  }
  return {
    chunk,
    headingKey: buildChunkDedupKey(chunk.heading),
    score: finalScore,
    sectionKey: extractChunkSectionPrefix(chunk.source, chunk.heading),
    tokenSet: new Set(bodyUniqueWords),
  };
}

function hasHighContentOverlap(
  candidateTokens: Set<string>,
  acceptedTokenSets: Array<Set<string>>,
): boolean {
  if (candidateTokens.size < MIN_TOKENS_FOR_OVERLAP_DEDUP) {
    return false;
  }
  for (const existing of acceptedTokenSets) {
    if (existing.size < MIN_TOKENS_FOR_OVERLAP_DEDUP) {
      continue;
    }
    let intersection = 0;
    for (const token of candidateTokens) {
      intersection += existing.has(token) ? 1 : 0;
    }
    const union = candidateTokens.size + existing.size - intersection;
    if (union > 0 && intersection / union >= CONTENT_OVERLAP_JACCARD_THRESHOLD) {
      return true;
    }
  }
  return false;
}

function hasCompetitiveOtherSection(
  candidates: InternalScoredChunk[],
  fromIndex: number,
  item: InternalScoredChunk,
  seenHeadings: Set<string>,
  sectionCounts: Map<string, number>,
): boolean {
  const minScore = item.score * CROSS_SECTION_COMPETITIVE_RATIO;
  for (let i = fromIndex; i < candidates.length; i++) {
    const other = candidates[i];
    if (other.score < minScore) {
      return false;
    }
    const distinctValid =
      !seenHeadings.has(other.headingKey) &&
      other.sectionKey !== item.sectionKey &&
      (sectionCounts.get(other.sectionKey) ?? 0) < MAX_CHUNKS_PER_SECTION;
    if (distinctValid) {
      return true;
    }
  }
  return false;
}

function deduplicateScoredChunks(
  candidates: InternalScoredChunk[],
  maxResults: number,
): ScoredChunkResult[] {
  const deduped: ScoredChunkResult[] = [];
  const deferred: InternalScoredChunk[] = [];
  const seenHeadings = new Set<string>();
  const sectionCounts = new Map<string, number>();
  const acceptedTokenSets: Array<Set<string>> = [];

  const isDup = (item: InternalScoredChunk) =>
    seenHeadings.has(item.headingKey) || hasHighContentOverlap(item.tokenSet, acceptedTokenSets);

  const accept = (item: InternalScoredChunk) => {
    seenHeadings.add(item.headingKey);
    sectionCounts.set(item.sectionKey, (sectionCounts.get(item.sectionKey) ?? 0) + 1);
    acceptedTokenSets.push(item.tokenSet);
    deduped.push({ chunk: item.chunk, score: item.score });
  };

  for (let idx = 0; idx < candidates.length && deduped.length < maxResults; idx++) {
    const item = candidates[idx];
    if (isDup(item)) {
      continue;
    }
    const sectionCount = sectionCounts.get(item.sectionKey) ?? 0;
    if (
      sectionCount >= MAX_CHUNKS_PER_SECTION &&
      hasCompetitiveOtherSection(candidates, idx + 1, item, seenHeadings, sectionCounts)
    ) {
      deferred.push(item);
      continue;
    }
    accept(item);
  }

  for (let idx = 0; idx < deferred.length && deduped.length < maxResults; idx++) {
    if (!isDup(deferred[idx])) {
      accept(deferred[idx]);
    }
  }

  return deduped;
}

export function rankKnowledgeChunks(params: {
  chunks: ScorableKnowledgeChunk[];
  currentPath?: string;
  maxResults: number;
  query: string;
  semanticTerms?: string;
}): ScoredChunkResult[] {
  const normalizedQuery = normalizeRagText(params.query).trim();
  const baseTokens = tokenizeRagQuery(normalizedQuery);
  const weightedTokens = buildWeightedQueryTokens(
    normalizedQuery,
    baseTokens,
    params.semanticTerms,
  );
  if (weightedTokens.length === 0 || params.chunks.length === 0) {
    return [];
  }

  const routeBoostKeywords = params.currentPath
    ? (ROUTE_BOOST_KEYWORDS.find((r) => params.currentPath?.includes(r.match))?.keywords ?? [])
    : [];

  const docTokensList = params.chunks.map((chunk) =>
    chunk.normalizedSearchText.split(/[^a-z0-9]+/).filter((t) => t.length >= 2),
  );
  const docCount = params.chunks.length;
  const avgDocLength =
    docTokensList.reduce((sum, tokens) => sum + tokens.length, 0) / Math.max(1, docCount);

  const docFreq = new Map<string, number>();
  for (const tokens of docTokensList) {
    for (const token of new Set(tokens)) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  const idf = (token: string): number => {
    const df = docFreq.get(token) ?? 0;
    return Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
  };

  const scoreCtx: QueryScoreContext = {
    avgDocLength,
    baseTokens,
    idf,
    normalizedQuery,
    routeBoostKeywords,
    weightedTokens,
  };
  const rawScored = params.chunks
    .map((chunk, idx) => scoreSingleChunk(scoreCtx, chunk, docTokensList[idx]))
    .filter((item): item is InternalScoredChunk => item !== null)
    .sort((a, b) => b.score - a.score);
  return deduplicateScoredChunks(rawScored, params.maxResults);
}
