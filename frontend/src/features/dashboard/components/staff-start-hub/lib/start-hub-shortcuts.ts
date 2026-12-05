const STORAGE_PREFIX = 'kstn_start_hub_shortcuts_v1:';
export const MAX_PINNED_SHORTCUTS = 9;

const listeners = new Set<() => void>();
const snapshotCache = new Map<string, { raw: string | null; parsed: string[] | null }>();

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

export function subscribePinnedShortcuts(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(STORAGE_PREFIX) || event.key === null) {
      listener();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

export function getServerPinnedShortcutsSnapshot(): string[] | null {
  return null;
}

/**
 * Returns `null` when the user has not customized shortcuts (use role defaults),
 * or an ordered list of pinned module IDs when customized.
 */
export function getPinnedShortcutIdsSnapshot(userId?: string | null): string[] | null {
  if (!userId || typeof window === 'undefined') {
    return null;
  }

  const key = getStorageKey(userId);
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return null;
  }

  const cached = snapshotCache.get(key);
  if (cached && cached.raw === raw) {
    return cached.parsed;
  }

  if (!raw) {
    snapshotCache.set(key, { raw: null, parsed: null });
    return null;
  }

  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) {
      snapshotCache.set(key, { raw, parsed: null });
      return null;
    }
    const deduped: string[] = [];
    for (const item of data) {
      if (typeof item === 'string' && item.trim() && !deduped.includes(item)) {
        deduped.push(item);
        if (deduped.length >= MAX_PINNED_SHORTCUTS) {
          break;
        }
      }
    }
    snapshotCache.set(key, { raw, parsed: deduped });
    return deduped;
  } catch {
    snapshotCache.set(key, { raw, parsed: null });
    return null;
  }
}

export function savePinnedShortcutIds(userId: string, ids: readonly string[]): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }
  const normalized = Array.from(new Set(ids.filter((id) => id.trim().length > 0))).slice(
    0,
    MAX_PINNED_SHORTCUTS,
  );
  const key = getStorageKey(userId);
  const serialized = JSON.stringify(normalized);
  try {
    window.localStorage.setItem(key, serialized);
    snapshotCache.set(key, { raw: serialized, parsed: normalized });
    emitChange();
  } catch {
    // Ignore storage quota or restricted context errors.
  }
}

export function resetPinnedShortcutIds(userId: string): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }
  const key = getStorageKey(userId);
  try {
    window.localStorage.removeItem(key);
    snapshotCache.set(key, { raw: null, parsed: null });
    emitChange();
  } catch {
    // Ignore restricted storage errors.
  }
}
