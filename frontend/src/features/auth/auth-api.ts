import axios, {
  AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";

import type { AuthResponse, AuthUser, LoginInput } from "./auth.types";

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface ApiErrorBody {
  message?: string | string[];
}

export type AuthSessionSnapshot =
  | { status: "authenticated"; user: AuthUser }
  | { status: "unauthenticated"; user: null }
  | { status: "unknown"; user: null };

type AuthSessionListener = (snapshot: AuthSessionSnapshot) => void;
type CrossTabEventType =
  | "login"
  | "logout"
  | "refresh-failed"
  | "refresh-started"
  | "refresh-succeeded"
  | "session-expired";

interface CrossTabEvent {
  createdAt: number;
  id: string;
  source: string;
  type: CrossTabEventType;
}

interface RefreshLease {
  expiresAt: number;
  owner: string;
}

const AUTH_ENDPOINTS_WITHOUT_REFRESH = [
  "/auth/login",
  "/auth/logout",
  "/auth/refresh-token",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/resend-verification",
];
const SESSION_CACHE_TTL_MS = 5 * 60_000;
const AUTH_CHANNEL_NAME = "kstn-auth-session";
const AUTH_EVENT_KEY = "kstn-auth-event";
const REFRESH_LEASE_KEY = "kstn-auth-refresh-lease";
const REFRESH_LEASE_MS = 12_000;
const TAB_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export const apiClient = axios.create({
  baseURL: "/api",
  timeout: 10_000,
  withCredentials: true,
});

const refreshClient = axios.create({
  baseURL: "/api",
  timeout: 10_000,
  withCredentials: true,
});

let sessionSnapshot: AuthSessionSnapshot = {
  status: "unknown",
  user: null,
};
let sessionCachedAt = 0;
let sessionRevision = 0;
let currentUserRequest: Promise<AuthUser> | null = null;
let refreshTokenRequest: Promise<void> | null = null;
let broadcastChannel: BroadcastChannel | null = null;
let crossTabInitialized = false;
const sessionListeners = new Set<AuthSessionListener>();
const refreshEventListeners = new Set<(event: CrossTabEvent) => void>();

function notifySessionListeners(): void {
  sessionListeners.forEach((listener) => listener(sessionSnapshot));
}

function setAuthenticated(user: AuthUser, broadcast = false): void {
  sessionRevision += 1;
  sessionCachedAt = Date.now();
  sessionSnapshot = { status: "authenticated", user };
  notifySessionListeners();

  if (broadcast) {
    publishCrossTabEvent("login");
  }
}

function setUnauthenticated(
  eventType?: "logout" | "session-expired",
  broadcast = false,
): void {
  sessionRevision += 1;
  sessionCachedAt = Date.now();
  sessionSnapshot = { status: "unauthenticated", user: null };
  notifySessionListeners();

  if (eventType && broadcast) {
    publishCrossTabEvent(eventType);
  }
}

function setUnknown(): void {
  sessionRevision += 1;
  sessionCachedAt = 0;
  sessionSnapshot = { status: "unknown", user: null };
  notifySessionListeners();
}

function createCrossTabEvent(type: CrossTabEventType): CrossTabEvent {
  return {
    createdAt: Date.now(),
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
    source: TAB_ID,
    type,
  };
}

function handleCrossTabEvent(event: CrossTabEvent): void {
  if (event.source === TAB_ID) {
    return;
  }

  refreshEventListeners.forEach((listener) => listener(event));

  if (event.type === "logout" || event.type === "session-expired") {
    setUnauthenticated();
  } else if (event.type === "login") {
    setUnknown();
  }
}

function initializeCrossTabEvents(): void {
  if (crossTabInitialized || typeof window === "undefined") {
    return;
  }

  crossTabInitialized = true;

  if (typeof BroadcastChannel === "function") {
    broadcastChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    broadcastChannel.addEventListener("message", (message: MessageEvent<CrossTabEvent>) => {
      handleCrossTabEvent(message.data);
    });
    return;
  }

  window.addEventListener("storage", (event: StorageEvent) => {
    if (event.key !== AUTH_EVENT_KEY || !event.newValue) {
      return;
    }

    try {
      handleCrossTabEvent(JSON.parse(event.newValue) as CrossTabEvent);
    } catch {
      // Ignore malformed events written by unrelated scripts.
    }
  });
}

function publishCrossTabEvent(type: CrossTabEventType): void {
  if (typeof window === "undefined") {
    return;
  }

  initializeCrossTabEvents();
  const event = createCrossTabEvent(type);

  if (broadcastChannel) {
    broadcastChannel.postMessage(event);
  } else {
    try {
      window.localStorage.setItem(AUTH_EVENT_KEY, JSON.stringify(event));
    } catch {
      // The current tab still receives in-memory session updates.
    }
  }
}

function readRefreshLease(): RefreshLease | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const value = window.localStorage.getItem(REFRESH_LEASE_KEY);
    return value ? (JSON.parse(value) as RefreshLease) : null;
  } catch {
    return null;
  }
}

function acquireRefreshLease(): boolean {
  if (typeof window === "undefined") {
    return true;
  }

  const currentLease = readRefreshLease();

  if (
    currentLease &&
    currentLease.owner !== TAB_ID &&
    currentLease.expiresAt > Date.now()
  ) {
    return false;
  }

  const nextLease: RefreshLease = {
    expiresAt: Date.now() + REFRESH_LEASE_MS,
    owner: TAB_ID,
  };

  try {
    window.localStorage.setItem(REFRESH_LEASE_KEY, JSON.stringify(nextLease));
    return readRefreshLease()?.owner === TAB_ID;
  } catch {
    return true;
  }
}

function releaseRefreshLease(): void {
  if (typeof window === "undefined") {
    return;
  }

  if (readRefreshLease()?.owner === TAB_ID) {
    try {
      window.localStorage.removeItem(REFRESH_LEASE_KEY);
    } catch {
      // The lease expires automatically even when storage becomes unavailable.
    }
  }
}

function waitForCrossTabRefresh(expiresAt: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeoutMs = Math.max(0, expiresAt - Date.now()) + 100;
    const timeoutId = window.setTimeout(() => {
      refreshEventListeners.delete(handleEvent);
      reject(new Error("Refresh coordination lease expired."));
    }, timeoutMs);

    const handleEvent = (event: CrossTabEvent) => {
      if (event.type !== "refresh-succeeded" && event.type !== "refresh-failed") {
        return;
      }

      window.clearTimeout(timeoutId);
      refreshEventListeners.delete(handleEvent);

      if (event.type === "refresh-succeeded") {
        resolve();
      } else {
        reject(new Error("Token refresh failed in another browser tab."));
      }
    };

    refreshEventListeners.add(handleEvent);
  });
}

async function refreshAuthentication(): Promise<void> {
  initializeCrossTabEvents();

  if (typeof window !== "undefined" && !acquireRefreshLease()) {
    const lease = readRefreshLease();

    if (lease) {
      await waitForCrossTabRefresh(lease.expiresAt);
      return;
    }
  }

  publishCrossTabEvent("refresh-started");

  try {
    const response = await refreshClient.post<AuthResponse>("/auth/refresh-token");
    setAuthenticated(response.data.user);
    publishCrossTabEvent("refresh-succeeded");
  } catch (error) {
    publishCrossTabEvent("refresh-failed");

    if (axios.isAxiosError(error) && error.response?.status === 401) {
      setUnauthenticated("session-expired", true);
    }

    throw error;
  } finally {
    releaseRefreshLease();
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequestConfig | undefined;
    const isExcludedEndpoint = AUTH_ENDPOINTS_WITHOUT_REFRESH.some((endpoint) =>
      request?.url?.includes(endpoint),
    );

    if (
      error.response?.status !== 401 ||
      !request ||
      request._retry ||
      isExcludedEndpoint
    ) {
      throw error;
    }

    request._retry = true;
    refreshTokenRequest ??= refreshAuthentication().finally(() => {
      refreshTokenRequest = null;
    });

    await refreshTokenRequest;
    return apiClient.request(request);
  },
);

export function getAuthSessionSnapshot(): AuthSessionSnapshot {
  return sessionSnapshot;
}

export function subscribeToAuthSession(listener: AuthSessionListener): () => void {
  initializeCrossTabEvents();
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export async function login(input: LoginInput): Promise<AuthUser> {
  const response = await apiClient.post<AuthResponse>("/auth/login", input);
  setAuthenticated(response.data.user, true);
  return response.data.user;
}

export function getCurrentUser(): Promise<AuthUser> {
  if (
    sessionSnapshot.status === "authenticated" &&
    Date.now() - sessionCachedAt < SESSION_CACHE_TTL_MS
  ) {
    return Promise.resolve(sessionSnapshot.user);
  }

  if (currentUserRequest) {
    return currentUserRequest;
  }

  const requestRevision = sessionRevision;
  currentUserRequest = apiClient
    .get<AuthUser>("/auth/me")
    .then((response) => {
      if (requestRevision === sessionRevision) {
        setAuthenticated(response.data);
      }

      return response.data;
    })
    .finally(() => {
      currentUserRequest = null;
    });

  return currentUserRequest;
}

export async function logout(): Promise<void> {
  await apiClient.post("/auth/logout");
  setUnauthenticated("logout", true);
}

export function parseRetryAfterSeconds(
  value: string | undefined,
  now = Date.now(),
): number | null {
  if (!value) {
    return null;
  }

  const delaySeconds = Number(value);

  if (Number.isFinite(delaySeconds) && delaySeconds >= 0) {
    return Math.ceil(delaySeconds);
  }

  const retryAt = Date.parse(value);

  if (Number.isNaN(retryAt)) {
    return null;
  }

  return Math.max(0, Math.ceil((retryAt - now) / 1_000));
}

export function getApiErrorMessage(error: unknown): string {
  if (!axios.isAxiosError<ApiErrorBody>(error)) {
    return "Đã xảy ra lỗi. Vui lòng thử lại.";
  }

  if (error.response?.status === 429) {
    const retryAfter = parseRetryAfterSeconds(error.response.headers["retry-after"]);
    return retryAfter === null
      ? "Bạn thao tác quá thường xuyên. Vui lòng thử lại sau ít phút."
      : `Bạn thao tác quá thường xuyên. Vui lòng thử lại sau ${retryAfter} giây.`;
  }

  const message = error.response?.data?.message;

  if (Array.isArray(message)) {
    return message[0] ?? "Dữ liệu không hợp lệ.";
  }

  if (typeof message === "string") {
    return message;
  }

  if (error.code === AxiosError.ERR_NETWORK) {
    return "Không thể kết nối đến máy chủ.";
  }

  return "Đã xảy ra lỗi. Vui lòng thử lại.";
}
