import { Types } from 'mongoose';

/**
 * Shared Decimal128 <-> number mapper for score fields.
 * Persistence keeps Decimal128 (no DB break); DTO/response always use number.
 * Use these helpers instead of parsing `$numberDecimal` manually.
 */

export type Decimal128Like =
  Types.Decimal128 | { $numberDecimal: string } | number | null | undefined;

export function toDecimal128(n: number): Types.Decimal128 {
  const safe = Number.isFinite(n) ? n : 0;
  return Types.Decimal128.fromString(String(safe));
}

export function fromDecimal128(v: Decimal128Like): number {
  if (v === null || v === undefined) {
    return 0;
  }
  if (typeof v === 'number') {
    return Number.isFinite(v) ? v : 0;
  }
  if (typeof v === 'object') {
    if ('$numberDecimal' in v) {
      const parsed = parseFloat(String((v as { $numberDecimal: string }).$numberDecimal));
      return Number.isFinite(parsed) ? parsed : 0;
    }
    const toString = (v as { toString?: () => string }).toString;
    if (typeof toString === 'function') {
      const raw = String(toString.call(v));
      if (raw && raw !== '[object Object]') {
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed)) {
          return parsed;
        }
      }
    }
  }
  const fallback = Number(v as unknown);
  return Number.isFinite(fallback) ? fallback : 0;
}

/** Canonical input is `totalScore`; legacy `score` stays as deprecated alias. */
export function normalizeScoreInput(
  input?: { score?: number | null; totalScore?: number | null } | number | null,
): number | undefined {
  if (input === null || input === undefined) {
    return undefined;
  }
  if (typeof input === 'number') {
    return Number.isFinite(input) ? input : undefined;
  }
  const raw = input.totalScore ?? input.score;
  if (raw === undefined || raw === null) {
    return undefined;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}
