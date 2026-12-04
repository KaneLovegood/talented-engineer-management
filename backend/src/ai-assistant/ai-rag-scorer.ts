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

const SYNONYM_MAP: Record<string, string[]> = {
  'bo sung': ['sua', 'thieu', 'minh chung', 'cap nhat', 'nop lai'],
  'cham diem': ['tieu chi', 'tham dinh', 'danh gia', 'thang diem', 'barem'],
  'dang ky': ['nop ho so', 'xet tuyen', 'ung tuyen', 'tai khoan'],
  dot: ['chu ky', 'xet tuyen', 'xet duyet', 'vong'],
  'ho so': ['ung tuyen', 'minh chung', 'thanh tich', 'don'],
  lich: ['deadline', 'han nop', 'moc thoi gian', 'su kien', 'calendar'],
  lop: ['xep lop', 'chuong trinh', 'danh sach', 'thanh vien'],
  'minh chung': ['tai lieu', 'file', 'tep', 'dinh kem', 'thanh tich'],
  'nhiem vu': ['task', 'viec can lam', 'nhac viec'],
  'phe duyet': ['trinh duyet', 'trung tuyen', 'xet duyet', 'ban giam hieu', 'phong dao tao'],
  'tinh diem': ['tuyen tinh', 'ma tran', 'theo bac', 'uoc tinh', 'thang diem'],
  'tro ly': ['ai', 'chatbot', 'tri thuc', 'chi duong'],
};

const ROUTE_BOOST_KEYWORDS: Array<{ keywords: string[]; match: string }> = [
  { keywords: ['cham diem', 'tieu chi', 'tham dinh', 'tuyen tinh', 'ma tran'], match: '/scoring' },
  { keywords: ['dot', 'xet tuyen', 'ho so', 'phe duyet'], match: '/admission-cycles' },
  { keywords: ['thanh tich', 'minh chung', 'khai bao', '20 muc'], match: '/achievements' },
  { keywords: ['chuong trinh', 'lop', 'xep lop', 'cong bo'], match: '/programs' },
  { keywords: ['bieu mau', 'thu vien mau', 'tieu chi', 'template'], match: '/templates' },
  { keywords: ['ho so', 'bo sung', 'nop', 'nop lai'], match: '/applications' },
  { keywords: ['lich', 'su kien', 'moc', 'han nop'], match: '/calendar' },
  { keywords: ['phan cong', 'can bo', 'nguoi cham'], match: '/reviewer-assignments' },
  { keywords: ['trung tuyen', 'phe duyet', 'ban giam hieu'], match: '/final-results' },
  { keywords: ['tro ly', 'tri thuc', 'cau hinh'], match: '/system-config/assistant' },
  { keywords: ['smtp', 'thong tin he thong', 'cam nang'], match: '/system-config' },
];

const BM25_K1 = 1.4;
const BM25_B = 0.75;

export function normalizeRagText(input: string): string {
  return input
    .replaceAll(/[Đđ]/g, 'd')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function tokenizeRagQuery(normalized: string): string[] {
  return normalized
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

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
    } else {
      edits += 1;
      if (edits > 1) {
        return false;
      }
      if (a.length > b.length) {
        i += 1;
      } else if (b.length > a.length) {
        j += 1;
      } else {
        i += 1;
        j += 1;
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

export function rankKnowledgeChunks(params: {
  chunks: ScorableKnowledgeChunk[];
  currentPath?: string;
  maxResults: number;
  query: string;
}): ScoredChunkResult[] {
  const normalizedQuery = normalizeRagText(params.query).trim();
  const baseTokens = tokenizeRagQuery(normalizedQuery);
  if (baseTokens.length === 0 || params.chunks.length === 0) {
    return [];
  }

  const expandedTokens = expandQueryTokens(normalizedQuery, baseTokens);
  const baseTokenSet = new Set(baseTokens);
  const routeBoostKeywords = params.currentPath
    ? (ROUTE_BOOST_KEYWORDS.find((r) => params.currentPath?.includes(r.match))?.keywords ?? [])
    : [];

  // Precompute document token stats for BM25
  const docTokensList = params.chunks.map((chunk) =>
    chunk.normalizedSearchText.split(/[^a-z0-9]+/).filter((t) => t.length >= 2),
  );
  const docCount = params.chunks.length;
  const avgDocLength =
    docTokensList.reduce((sum, tokens) => sum + tokens.length, 0) / Math.max(1, docCount);

  const docFreq = new Map<string, number>();
  for (const tokens of docTokensList) {
    const unique = new Set(tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  const idf = (token: string): number => {
    const df = docFreq.get(token) ?? 0;
    return Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
  };

  const rawScored: ScoredChunkResult[] = [];
  for (let idx = 0; idx < params.chunks.length; idx++) {
    const chunk = params.chunks[idx];
    const docTokens = docTokensList[idx];
    const docLen = Math.max(1, docTokens.length);
    const termFreq = new Map<string, number>();
    for (const t of docTokens) {
      termFreq.set(t, (termFreq.get(t) ?? 0) + 1);
    }

    const normalizedHeading = normalizeRagText(chunk.heading);
    const headingWords = new Set(normalizedHeading.split(/[^a-z0-9]+/).filter(Boolean));
    const bodyUniqueWords = Array.from(termFreq.keys());

    let bm25Score = 0;
    let exactBaseHits = 0;

    for (const token of expandedTokens) {
      const isBase = baseTokenSet.has(token);
      let tf = termFreq.get(token) ?? 0;
      let fuzzyFactor = 1;

      if (tf === 0 && isBase && token.length >= 5) {
        const fuzzyMatch = bodyUniqueWords.find((w) => isWithinEditDistanceOne(token, w));
        if (fuzzyMatch) {
          tf = termFreq.get(fuzzyMatch) ?? 0;
          fuzzyFactor = 0.65;
        }
      }

      if (tf > 0) {
        if (isBase) {
          exactBaseHits += 1;
        }
        const tokenWeight = isBase ? 1.0 : 0.45;
        const numerator = tf * (BM25_K1 + 1);
        const denominator = tf + BM25_K1 * (1 - BM25_B + (BM25_B * docLen) / avgDocLength);
        bm25Score += idf(token) * (numerator / denominator) * tokenWeight * fuzzyFactor;
      }

      if (headingWords.has(token)) {
        bm25Score += isBase ? 2.2 : 0.8;
      }
    }

    // Phrase & bigram bonuses
    if (normalizedQuery.length >= 4 && normalizedHeading.includes(normalizedQuery)) {
      bm25Score += 8;
    }

    for (let i = 0; i < baseTokens.length - 1; i++) {
      const bigram = `${baseTokens[i]} ${baseTokens[i + 1]}`;
      if (normalizedHeading.includes(bigram)) {
        bm25Score += 4.5;
      } else if (chunk.normalizedSearchText.includes(bigram)) {
        bm25Score += 2.0;
      }
    }

    if (routeBoostKeywords.some((kw) => normalizedHeading.includes(kw))) {
      bm25Score += 1.6;
    }

    // Apply custom knowledge priority boost (admin-edited docs outrank static files)
    const priorityMultiplier = chunk.priority ?? 1;
    const finalScore = Math.round(bm25Score * priorityMultiplier * 100) / 100;

    const minBaseRequired = baseTokens.length >= 3 ? 2 : 1;
    if (exactBaseHits >= minBaseRequired && finalScore >= 2.2) {
      rawScored.push({ chunk, score: finalScore });
    }
  }

  rawScored.sort((a, b) => b.score - a.score);

  // Deduplicate near-identical headings (e.g. custom DB doc overriding static markdown)
  const deduped: ScoredChunkResult[] = [];
  const seenHeadings = new Set<string>();
  for (const item of rawScored) {
    const headingKey = normalizeRagText(item.chunk.heading)
      .replaceAll(/[^a-z0-9]+/g, ' ')
      .trim();
    if (seenHeadings.has(headingKey)) {
      continue;
    }
    seenHeadings.add(headingKey);
    deduped.push(item);
    if (deduped.length >= params.maxResults) {
      break;
    }
  }

  return deduped;
}
