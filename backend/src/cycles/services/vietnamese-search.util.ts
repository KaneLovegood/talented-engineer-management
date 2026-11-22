const VI_CHAR_CLASSES: Record<string, string> = {
  a: '[aàáảãạăằắẳẵặâầấẩẫậ]',
  d: '[dđ]',
  e: '[eèéẻẽẹêềếểễệ]',
  i: '[iìíỉĩị]',
  o: '[oòóỏõọôồốổỗộơờớởỡợ]',
  u: '[uùúủũụưừứửữự]',
  y: '[yỳýỷỹỵ]',
};

const MAX_QUERY_LENGTH = 80;
const MAX_TOKENS = 6;

function normalizeVietnameseToken(token: string): string {
  return token
    .replace(/[Đđ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escapeRegexChar(ch: string): string {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractNormalizedTokens(rawQuery: string | undefined): string[] {
  const trimmed = rawQuery?.trim().slice(0, MAX_QUERY_LENGTH);
  if (!trimmed) {
    return [];
  }

  const normalized = trimmed
    .split(/\s+/)
    .map((token) => normalizeVietnameseToken(token))
    .filter(Boolean);

  return Array.from(new Set(normalized)).slice(0, MAX_TOKENS);
}

function buildVietnameseTokenRegex(normalizedToken: string): RegExp {
  let pattern = '';
  for (const ch of normalizedToken) {
    pattern += VI_CHAR_CLASSES[ch] ?? escapeRegexChar(ch);
  }
  return new RegExp(pattern, 'i');
}

/**
 * Builds a MongoDB `$and` filter where every whitespace-delimited token must match
 * at least one target field, supporting Vietnamese accent-insensitive search.
 */
export function buildVietnameseSearchFilter(
  rawQuery: string | undefined,
  fields: readonly string[],
): Record<string, unknown> | null {
  if (fields.length === 0) {
    return null;
  }

  const tokens = extractNormalizedTokens(rawQuery);
  if (tokens.length === 0) {
    return null;
  }

  const clauses = tokens.map((token) => {
    const regex = buildVietnameseTokenRegex(token);
    return { $or: fields.map((field) => ({ [field]: regex })) };
  });

  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

export function normalizeVietnameseSearchCacheKey(rawQuery: string | undefined): string {
  return extractNormalizedTokens(rawQuery).join(' ');
}

/** Sorts cohort codes descending by numeric cohort (e.g. K27, K25, K21, K18). */
export function sortCohortCodesDesc(cohorts: string[]): string[] {
  const unique = Array.from(
    new Set(cohorts.map((item) => item.trim().toUpperCase()).filter(Boolean)),
  );
  return unique.sort((a, b) => {
    const numA = Number.parseInt(a.replace(/\D+/g, ''), 10);
    const numB = Number.parseInt(b.replace(/\D+/g, ''), 10);
    if (Number.isFinite(numA) && Number.isFinite(numB) && numA !== numB) {
      return numB - numA;
    }
    return b.localeCompare(a);
  });
}
