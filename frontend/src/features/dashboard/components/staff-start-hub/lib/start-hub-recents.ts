import { resolveWorkspaceRouteMeta } from '@/features/workspace-tabs/lib/route-meta';

export interface RecentVisit {
  href: string;
  title: string;
  iconKey: string;
  visitedAt: number;
}

const STORAGE_PREFIX = 'kstn_start_hub_recents:';
const MAX_RECENT_VISITS = 8;
const EMPTY_RECENTS: RecentVisit[] = [];

const listeners = new Set<() => void>();
const snapshotCache = new Map<string, { raw: string | null; parsed: RecentVisit[] }>();

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

function isValidRecentVisit(value: unknown): value is RecentVisit {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<RecentVisit>;
  return (
    typeof candidate.href === 'string' &&
    candidate.href.startsWith('/dashboard/') &&
    typeof candidate.title === 'string' &&
    typeof candidate.iconKey === 'string' &&
    typeof candidate.visitedAt === 'number'
  );
}

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeRecentVisits(listener: () => void): () => void {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key?.startsWith(STORAGE_PREFIX)) {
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

export function getServerRecentVisitsSnapshot(): RecentVisit[] {
  return EMPTY_RECENTS;
}

export function getRecentVisitsSnapshot(userId?: string | null): RecentVisit[] {
  if (!userId || typeof window === 'undefined') {
    return EMPTY_RECENTS;
  }
  const key = getStorageKey(userId);
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return EMPTY_RECENTS;
  }

  const cached = snapshotCache.get(key);
  if (cached && cached.raw === raw) {
    return cached.parsed;
  }

  if (!raw) {
    snapshotCache.set(key, { raw: null, parsed: EMPTY_RECENTS });
    return EMPTY_RECENTS;
  }

  try {
    const data: unknown = JSON.parse(raw);
    const parsed = Array.isArray(data) ? data.filter(isValidRecentVisit) : EMPTY_RECENTS;
    const result = parsed.length > 0 ? parsed : EMPTY_RECENTS;
    snapshotCache.set(key, { raw, parsed: result });
    return result;
  } catch {
    snapshotCache.set(key, { raw, parsed: EMPTY_RECENTS });
    return EMPTY_RECENTS;
  }
}

export function recordRecentVisit(userId: string, href: string, customTitle?: string): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }
  const cleanHref = href.trim();
  const pathname = cleanHref.split('?')[0];
  if (!pathname.startsWith('/dashboard/') || pathname === '/dashboard/notifications') {
    return;
  }

  const meta = resolveWorkspaceRouteMeta(cleanHref);
  const nextItem: RecentVisit = {
    href: cleanHref,
    title: customTitle?.trim() || meta.title,
    iconKey: meta.iconKey,
    visitedAt: Date.now(),
  };

  const existing = getRecentVisitsSnapshot(userId);
  const deduped = existing.filter((item) => item.href !== cleanHref);
  const nextList = [nextItem, ...deduped].slice(0, MAX_RECENT_VISITS);

  const key = getStorageKey(userId);
  const serialized = JSON.stringify(nextList);
  try {
    window.localStorage.setItem(key, serialized);
    snapshotCache.set(key, { raw: serialized, parsed: nextList });
    emitChange();
  } catch {
    // Ignore storage quota or restricted context errors.
  }
}

export function formatRelativeVisitTime(visitedAt: number, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - visitedAt);
  if (diffMs < 60_000) {
    return 'Vừa xem';
  }
  if (diffMs < 3_600_000) {
    return `${Math.floor(diffMs / 60_000)} phút trước`;
  }
  if (diffMs < 86_400_000) {
    return `${Math.floor(diffMs / 3_600_000)} giờ trước`;
  }
  return `${Math.floor(diffMs / 86_400_000)} ngày trước`;
}
