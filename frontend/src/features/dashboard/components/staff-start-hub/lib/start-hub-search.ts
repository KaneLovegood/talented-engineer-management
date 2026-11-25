export type SearchEntryKind =
  | 'tab'
  | 'create'
  | 'program'
  | 'cycle'
  | 'ruleset'
  | 'module'
  | 'utility'
  | 'recent'
  | 'notification';

export type SearchTagTone = 'warn' | 'accent' | 'ok' | 'neutral';

export interface SearchCandidate {
  id: string;
  kind: SearchEntryKind;
  title: string;
  subtitle: string;
  tag: string;
  tagTone: SearchTagTone;
  href: string;
  keywords?: string;
  tabId?: string;
  actionId?: string;
  notificationId?: string;
}

const QUERY_SYNONYMS: Record<string, readonly string[]> = {
  ai: ['tro ly ao'],
  bot: ['tro ly ao'],
  dark: ['giao dien sang toi'],
  dau: ['ket qua xet tuyen'],
  don: ['mau don mau bieu'],
  form: ['mau don mau bieu'],
  giam: ['giang vien phan cong cham'],
  gv: ['giang vien phan cong cham'],
  light: ['giao dien sang toi'],
  mk: ['mat khau'],
  pass: ['mat khau'],
  password: ['mat khau'],
  quyen: ['vai tro phan quyen'],
  rbac: ['vai tro phan quyen'],
  rubric: ['tieu chi'],
  sv: ['sinh vien'],
  theme: ['giao dien sang toi'],
};

const CREATE_INTENT_TOKENS = new Set(['tao', 'them', 'mo', 'soan', 'lap']);

const KIND_PRIORITY: Record<SearchEntryKind, number> = {
  tab: 90,
  program: 80,
  cycle: 80,
  ruleset: 80,
  create: 70,
  module: 60,
  utility: 50,
  recent: 40,
  notification: 30,
};

const KIND_SCORE_BONUS: Record<SearchEntryKind, number> = {
  tab: 14,
  program: 12,
  cycle: 12,
  ruleset: 12,
  create: 8,
  module: 6,
  utility: 5,
  recent: 4,
  notification: 2,
};

export function normalizeForSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function buildVietnameseAcronym(value: string): string {
  const words = normalizeForSearch(value).split(' ').filter(Boolean);
  if (words.length < 2) {
    return '';
  }
  return words.map((word) => word[0]).join('');
}

export function expandQuerySynonyms(normalizedQuery: string): string[] {
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) {
    return [];
  }
  return tokens;
}

function getTokenVariants(token: string, allTokens: readonly string[]): string[] {
  const variants = [token];
  if (token === 'khao' && allTokens.includes('giam')) {
    variants.push('phan cong cham');
  }
  if (token === 'tuyen' && allTokens.includes('trung')) {
    variants.push('ket qua xet tuyen');
  }
  if (token === 'trung' && allTokens.includes('tuyen')) {
    variants.push('ket qua xet tuyen');
  }
  const mapped = QUERY_SYNONYMS[token];
  if (mapped) {
    variants.push(...mapped);
  }
  return variants;
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > 1) {
    return false;
  }
  if (a === b) {
    return true;
  }

  // Check single adjacent transposition (e.g., "tuyern" vs "tuyen" handled by length diff too, or "tueny" vs "tuyen")
  if (lenA === lenB) {
    let diffs = 0;
    let firstDiff = -1;
    for (let i = 0; i < lenA; i += 1) {
      if (a[i] !== b[i]) {
        diffs += 1;
        if (firstDiff === -1) {
          firstDiff = i;
        } else if (
          diffs === 2 &&
          i === firstDiff + 1 &&
          a[firstDiff] === b[i] &&
          a[i] === b[firstDiff]
        ) {
          // Adjacent transposition counts as 1 edit if no other mismatch follows
          continue;
        }
        if (diffs > 1) {
          return false;
        }
      }
    }
    return true;
  }

  // Insertion / deletion of 1 character
  const shorter = lenA < lenB ? a : b;
  const longer = lenA < lenB ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else if (!skipped) {
      skipped = true;
      j += 1;
    } else {
      return false;
    }
  }
  return true;
}

export function isSingleEditMatch(queryToken: string, candidateWords: readonly string[]): boolean {
  if (queryToken.length < 4) {
    return false;
  }
  return candidateWords.some(
    (word) =>
      Math.abs(word.length - queryToken.length) <= 1 && editDistanceAtMostOne(queryToken, word),
  );
}

interface CandidateMatch {
  candidate: SearchCandidate;
  score: number;
}

function matchesPhraseInText(
  phrase: string,
  textNorm: string,
  words: readonly string[],
): 'exact' | 'prefix' | 'sub' | null {
  if (!phrase || !textNorm) {
    return null;
  }
  const phraseTokens = phrase.split(' ').filter(Boolean);
  if (phraseTokens.length > 1) {
    const allHit = phraseTokens.every((part) => textNorm.includes(part));
    return allHit ? 'sub' : null;
  }
  const single = phraseTokens[0];
  if (words.includes(single)) {
    return 'exact';
  }
  if (words.some((w) => w.startsWith(single))) {
    return 'prefix';
  }
  if (textNorm.includes(single)) {
    return 'sub';
  }
  return null;
}

function scoreCandidate(
  candidate: SearchCandidate,
  queryNorm: string,
  tokens: readonly string[],
  hasCreateIntent: boolean,
): number | null {
  const titleNorm = normalizeForSearch(candidate.title);
  const subtitleNorm = normalizeForSearch(candidate.subtitle);
  const keywordsNorm = normalizeForSearch(candidate.keywords ?? '');
  const acronymNorm = [
    buildVietnameseAcronym(candidate.title),
    buildVietnameseAcronym(candidate.subtitle),
  ]
    .filter(Boolean)
    .join(' ');

  const titleWords = titleNorm.split(' ').filter(Boolean);
  const subtitleWords = subtitleNorm.split(' ').filter(Boolean);
  const keywordWords = keywordsNorm.split(' ').filter(Boolean);
  const acronymWords = acronymNorm.split(' ').filter(Boolean);
  const allCandidateWords = [...titleWords, ...subtitleWords, ...keywordWords];

  let score = 0;
  let allMatchedInTitle = true;
  let usedTypoFallback = false;

  for (const token of tokens) {
    const variants = getTokenVariants(token, tokens);
    let bestTokenScore = 0;
    let matchedInTitle = false;

    for (const variant of variants) {
      const titleHit = matchesPhraseInText(variant, titleNorm, titleWords);
      if (titleHit === 'exact') {
        bestTokenScore = Math.max(bestTokenScore, 38);
        matchedInTitle = true;
      } else if (titleHit === 'prefix') {
        bestTokenScore = Math.max(bestTokenScore, 30);
        matchedInTitle = true;
      } else if (titleHit === 'sub') {
        bestTokenScore = Math.max(bestTokenScore, 20);
        matchedInTitle = true;
      }

      if (acronymWords.includes(variant)) {
        bestTokenScore = Math.max(bestTokenScore, 28);
      } else if (acronymWords.some((acro) => acro.startsWith(variant))) {
        bestTokenScore = Math.max(bestTokenScore, 22);
      }

      const subtitleHit = matchesPhraseInText(variant, subtitleNorm, subtitleWords);
      if (subtitleHit === 'exact' || subtitleHit === 'prefix') {
        bestTokenScore = Math.max(bestTokenScore, 16);
      } else if (subtitleHit === 'sub') {
        bestTokenScore = Math.max(bestTokenScore, 11);
      }

      const keywordHit = matchesPhraseInText(variant, keywordsNorm, keywordWords);
      if (keywordHit === 'exact' || keywordHit === 'prefix') {
        bestTokenScore = Math.max(bestTokenScore, 12);
      } else if (keywordHit === 'sub') {
        bestTokenScore = Math.max(bestTokenScore, 9);
      }
    }

    if (bestTokenScore === 0) {
      if (isSingleEditMatch(token, allCandidateWords)) {
        bestTokenScore = 6;
        usedTypoFallback = true;
        matchedInTitle = false;
      } else {
        return null;
      }
    }

    if (!matchedInTitle) {
      allMatchedInTitle = false;
    }
    score += bestTokenScore;
  }

  if (!usedTypoFallback) {
    if (titleNorm === queryNorm) {
      score += 140;
    } else if (titleNorm.startsWith(queryNorm)) {
      score += 100;
    }
    if (acronymWords.includes(queryNorm)) {
      score += 90;
    }
    if (allMatchedInTitle) {
      score += 35;
    }
  } else {
    score = Math.min(score, 40);
  }

  if (hasCreateIntent && candidate.kind === 'create') {
    score += 24;
  }

  score += KIND_SCORE_BONUS[candidate.kind];
  if (candidate.kind === 'tab' && candidate.tagTone === 'warn') {
    score += 4;
  }

  return score;
}

function deduplicateByHref(candidates: readonly SearchCandidate[]): SearchCandidate[] {
  const byHref = new Map<string, SearchCandidate>();
  for (const candidate of candidates) {
    const key = candidate.href;
    const existing = byHref.get(key);
    if (!existing) {
      byHref.set(key, candidate);
      continue;
    }
    const existingPriority =
      KIND_PRIORITY[existing.kind] +
      (existing.kind === 'tab' && existing.tagTone === 'warn' ? 5 : 0);
    const candidatePriority =
      KIND_PRIORITY[candidate.kind] +
      (candidate.kind === 'tab' && candidate.tagTone === 'warn' ? 5 : 0);
    if (candidatePriority > existingPriority) {
      byHref.set(key, candidate);
    }
  }
  return Array.from(byHref.values());
}

export function rankSearchCandidates(
  candidates: readonly SearchCandidate[],
  rawQuery: string,
  limit = 10,
): SearchCandidate[] {
  const trimmedRaw = rawQuery.trim();
  const queryNorm = normalizeForSearch(rawQuery);
  if (!queryNorm) {
    return [];
  }

  const tokens = expandQuerySynonyms(queryNorm);
  if (tokens.length === 0) {
    return [];
  }

  const hasCreateIntent =
    trimmedRaw.startsWith('+') || tokens.some((token) => CREATE_INTENT_TOKENS.has(token));

  const deduped = deduplicateByHref(candidates);
  const scored: CandidateMatch[] = [];

  for (const candidate of deduped) {
    const score = scoreCandidate(candidate, queryNorm, tokens, hasCreateIntent);
    if (score !== null) {
      scored.push({ candidate, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.candidate.title.localeCompare(b.candidate.title, 'vi');
  });

  return scored.slice(0, limit).map((item) => item.candidate);
}

export function mapItemsToSearchCandidates(
  items: ReadonlyArray<{
    id: string;
    title: string;
    shortTitle?: string;
    description: string;
    href: string;
    keywords: string;
  }>,
  kind: SearchEntryKind,
  tag: string,
  tagTone: SearchTagTone,
  idPrefix: string,
  includeActionId = false,
): SearchCandidate[] {
  return items.map((item) => ({
    id: `${idPrefix}:${item.id}`,
    kind,
    title: item.title,
    subtitle: item.description,
    tag,
    tagTone,
    href: item.href,
    ...(includeActionId ? { actionId: item.id } : {}),
    keywords: `${item.shortTitle ?? ''} ${item.description} ${item.keywords}`,
  }));
}

export function buildActivitySearchCandidates(input: {
  tabs: ReadonlyArray<{ id: string; title: string; href: string; isDraft: boolean }>;
  recents: ReadonlyArray<{ href: string; title: string; subtitle: string }>;
  notifications: ReadonlyArray<{
    id: string;
    title: string;
    subtitle: string;
    href: string;
    read: boolean;
    message?: string | null;
  }>;
}): SearchCandidate[] {
  return [
    ...input.tabs.map((tab) => ({
      id: `tab:${tab.id}`,
      kind: 'tab' as const,
      title: tab.title,
      subtitle: tab.isDraft ? 'Đang mở ở tab khác' : 'Quay lại trang đang mở',
      tag: tab.isDraft ? 'Chưa lưu' : 'Đang mở',
      tagTone: (tab.isDraft ? 'warn' : 'accent') as SearchTagTone,
      href: tab.href,
      tabId: tab.id,
      keywords: `${tab.title} ${tab.href} tab dang mo chua luu`,
    })),
    ...input.recents.map((visit) => ({
      id: `recent:${visit.href}`,
      kind: 'recent' as const,
      title: visit.title,
      subtitle: visit.subtitle,
      tag: 'Vừa mở',
      tagTone: 'neutral' as const,
      href: visit.href,
      keywords: `${visit.title} gan day vua mo`,
    })),
    ...input.notifications.map((notif) => ({
      id: `notif:${notif.id}`,
      kind: 'notification' as const,
      title: notif.title,
      subtitle: notif.subtitle,
      tag: 'Thông báo',
      tagTone: (notif.read ? 'neutral' : 'accent') as SearchTagTone,
      href: notif.href,
      notificationId: notif.id,
      keywords: `${notif.message ?? ''} thong bao cap nhat`,
    })),
  ];
}
