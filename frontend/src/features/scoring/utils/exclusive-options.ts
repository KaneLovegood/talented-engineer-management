/**
 * Helpers for mutually exclusive options in multi-select questions.
 *
 * A rule is stored as `validation.exclusivePairs`, where each pair `[a, b]`
 * means option `a` and option `b` cannot be selected together.
 */

function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|||');
}

/**
 * Normalize raw pairs: drop malformed entries, self-pairs, duplicates and
 * (optionally) pairs referencing options that no longer exist.
 */
export function normalizeExclusivePairs(
  rawPairs: unknown,
  options?: readonly string[],
): string[][] {
  if (!Array.isArray(rawPairs)) {
    return [];
  }
  const allowed = options ? new Set(options) : null;
  const seen = new Set<string>();
  const result: string[][] = [];
  for (const pair of rawPairs) {
    if (!Array.isArray(pair) || pair.length !== 2) {
      continue;
    }
    const [a, b] = pair;
    if (typeof a !== 'string' || typeof b !== 'string') {
      continue;
    }
    const left = a.trim();
    const right = b.trim();
    if (!left || !right || left === right) {
      continue;
    }
    if (allowed && (!allowed.has(left) || !allowed.has(right))) {
      continue;
    }
    const key = pairKey(left, right);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push([left, right].sort() as [string, string]);
  }
  result.sort((p1, p2) => pairKey(p1[0], p1[1]).localeCompare(pairKey(p2[0], p2[1])));
  return result;
}

/**
 * Find the first exclusive pair violated by the current selection.
 * Returns the offending pair or `null` when the selection is valid.
 */
export function findExclusiveViolation(
  selected: readonly string[],
  rawPairs: unknown,
): [string, string] | null {
  const pairs = normalizeExclusivePairs(rawPairs);
  if (pairs.length === 0 || selected.length < 2) {
    return null;
  }
  const selectedSet = new Set(selected);
  for (const [a, b] of pairs) {
    if (selectedSet.has(a) && selectedSet.has(b)) {
      return [a, b];
    }
  }
  return null;
}

/**
 * When the user is about to select `option`, return the already-selected
 * option that conflicts with it (if any).
 */
export function getExclusiveConflict(
  option: string,
  selected: readonly string[],
  rawPairs: unknown,
): string | null {
  const pairs = normalizeExclusivePairs(rawPairs);
  if (pairs.length === 0) {
    return null;
  }
  const selectedSet = new Set(selected);
  for (const [a, b] of pairs) {
    if (option === a && selectedSet.has(b)) {
      return b;
    }
    if (option === b && selectedSet.has(a)) {
      return a;
    }
  }
  return null;
}

/**
 * Options that must be hidden because they conflict with the current
 * selection. An unselected option is hidden when pairing it with any
 * selected option would violate an exclusive pair. Deselecting the
 * conflicting option makes the hidden choice visible again.
 */
export function getHiddenExclusiveOptions(
  options: readonly string[],
  selected: readonly string[],
  rawPairs: unknown,
): Set<string> {
  const pairs = normalizeExclusivePairs(rawPairs, options);
  const hidden = new Set<string>();
  if (pairs.length === 0 || selected.length === 0) {
    return hidden;
  }
  const selectedSet = new Set(selected);
  for (const [a, b] of pairs) {
    if (selectedSet.has(a) && !selectedSet.has(b)) {
      hidden.add(b);
    }
    if (selectedSet.has(b) && !selectedSet.has(a)) {
      hidden.add(a);
    }
  }
  return hidden;
}
