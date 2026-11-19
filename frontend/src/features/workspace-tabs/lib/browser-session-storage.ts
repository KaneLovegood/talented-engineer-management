import {
  WORKSPACE_SESSION_COOKIE,
  type WorkspacePersistedState,
  type WorkspaceTab,
} from '../types';

const STORAGE_PREFIX = 'kstn_workspace_tabs:';

/** Returns the per-user localStorage key for workspace tabs and drafts. */
export function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

/** Reads the browser-session cookie value without throwing in SSR or restricted contexts. */
export function readBrowserSessionCookie(): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  try {
    const cookies = document.cookie ? document.cookie.split(';') : [];
    for (const rawCookie of cookies) {
      const trimmed = rawCookie.trim();
      const prefix = `${WORKSPACE_SESSION_COOKIE}=`;
      if (trimmed.startsWith(prefix)) {
        const value = decodeURIComponent(trimmed.slice(prefix.length)).trim();
        return value || null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Returns the active browser-session ID or creates a new session cookie
 * without Expires/Max-Age so it persists across app tab closes but expires
 * when the browser itself closes.
 */
export function getOrCreateBrowserSessionId(): string {
  const existing = readBrowserSessionCookie();
  if (existing) {
    return existing;
  }

  const nextId =
    globalThis.crypto?.randomUUID?.() ??
    `ws-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  if (typeof document !== 'undefined') {
    try {
      document.cookie = `${WORKSPACE_SESSION_COOKIE}=${encodeURIComponent(nextId)}; path=/; SameSite=Lax`;
    } catch {
      // Ignore cookie write errors (e.g., restricted environments) and keep in-memory ID.
    }
  }

  return nextId;
}

function isValidTab(value: unknown): value is WorkspaceTab {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<WorkspaceTab>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.href === 'string' &&
    candidate.href.length > 0 &&
    typeof candidate.title === 'string' &&
    typeof candidate.iconKey === 'string' &&
    (candidate.openerTabId === null || typeof candidate.openerTabId === 'string')
  );
}

function isValidPersistedState(
  value: unknown,
  cookieSessionId: string,
): value is WorkspacePersistedState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Partial<WorkspacePersistedState>;
  return (
    candidate.browserSessionId === cookieSessionId &&
    typeof candidate.activeTabId === 'string' &&
    Array.isArray(candidate.tabs) &&
    candidate.tabs.length > 0 &&
    candidate.tabs.every(isValidTab) &&
    Boolean(candidate.drafts) &&
    typeof candidate.drafts === 'object' &&
    !Array.isArray(candidate.drafts)
  );
}

/** Loads persisted workspace tabs/drafts only if the current browser-session cookie matches. */
export function loadWorkspaceSessionState(userId: string): WorkspacePersistedState | null {
  if (!userId || typeof window === 'undefined') {
    return null;
  }

  const storageKey = getStorageKey(userId);
  const cookieSessionId = readBrowserSessionCookie();

  if (!cookieSessionId) {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors.
    }
    return null;
  }

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidPersistedState(parsed, cookieSessionId)) {
      window.localStorage.removeItem(storageKey);
      return null;
    }
    return parsed;
  } catch {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage errors.
    }
    return null;
  }
}

/** Persists the current user's workspace tabs and drafts to localStorage. */
export function saveWorkspaceSessionState(userId: string, state: WorkspacePersistedState): void {
  if (!userId || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota or access errors.
  }
}

/** Clears the user's persisted workspace state and expires the browser-session cookie. */
export function clearWorkspaceSessionStorage(userId?: string | null): void {
  if (typeof window !== 'undefined' && userId) {
    try {
      window.localStorage.removeItem(getStorageKey(userId));
    } catch {
      // Ignore storage errors.
    }
  }
  if (typeof document !== 'undefined') {
    try {
      document.cookie = `${WORKSPACE_SESSION_COOKIE}=; path=/; Max-Age=0; SameSite=Lax`;
    } catch {
      // Ignore cookie errors.
    }
  }
}
