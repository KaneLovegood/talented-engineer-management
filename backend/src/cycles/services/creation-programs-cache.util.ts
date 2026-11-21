interface CacheEntry<T> {
  expiresAt: number;
  value: T;
}

/**
 * Lightweight bounded in-memory TTL cache to protect MongoDB from repeated
 * identical lookups or burst spam on read-only picker endpoints.
 */
export class BoundedTtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
  ) {}

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T): void {
    const now = Date.now();
    if (this.store.size >= this.maxEntries) {
      for (const [existingKey, existing] of this.store) {
        if (existing.expiresAt <= now) {
          this.store.delete(existingKey);
        }
      }
      if (this.store.size >= this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== undefined) {
          this.store.delete(oldestKey);
        }
      }
    }
    this.store.set(key, { expiresAt: now + this.ttlMs, value });
  }
}

function canonicalizeScopeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    const normalizedItems = value.map((item) => canonicalizeScopeValue(item));
    if (normalizedItems.every((item): item is string => typeof item === 'string')) {
      return [...normalizedItems].sort((a, b) => a.localeCompare(b));
    }
    return normalizedItems;
  }
  if (value instanceof RegExp) {
    return value.toString();
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = canonicalizeScopeValue(record[key]);
    }
    return sorted;
  }
  return value;
}

export function buildScopeCacheKey(scopeFilter: Record<string, unknown>): string {
  return JSON.stringify(canonicalizeScopeValue(scopeFilter));
}
