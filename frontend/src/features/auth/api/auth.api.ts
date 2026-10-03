import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

import {
  assertAuthUser,
  type AuthResponse,
  type AuthUser,
  type LoginInput,
} from '@/features/auth/types/auth.types';
import {
  getAuthSessionSnapshot,
  subscribeToAuthSession as subscribeToAuthSessionStore,
  useAuthSessionStore,
} from '@/stores/auth.store';

export type { AuthSessionSnapshot } from '@/stores/auth.store';
export { getAuthSessionSnapshot };

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

type CrossTabEventType =
  | 'login'
  | 'logout'
  | 'refresh-failed'
  | 'refresh-started'
  | 'refresh-succeeded'
  | 'session-expired';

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
  '/auth/login',
  '/auth/logout',
  '/auth/refresh-token',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/resend-verification',
];
const SESSION_CACHE_TTL_MS = 5 * 60_000;
const AUTH_CHANNEL_NAME = 'kstn-auth-session';
const AUTH_EVENT_KEY = 'kstn-auth-event';
const REFRESH_LEASE_KEY = 'kstn-auth-refresh-lease';
const REFRESH_LOCK_NAME = 'kstn-auth-refresh';
const REFRESH_LEASE_MS = 12_000;
const CONCURRENT_REFRESH_CODE = 'AUTH_REFRESH_ALREADY_ROTATED';
const CONCURRENT_REFRESH_RECOVERY_DELAYS_MS = [0, 75, 150, 300, 600] as const;
const TAB_ID =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  withCredentials: true,
});

const refreshClient = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  withCredentials: true,
});

let currentUserRequest: Promise<AuthUser> | null = null;
let refreshTokenRequest: Promise<void> | null = null;
let broadcastChannel: BroadcastChannel | null = null;
let crossTabInitialized = false;
const refreshEventListeners = new Set<(event: CrossTabEvent) => void>();

function setAuthenticated(user: AuthUser, broadcast = false): void {
  useAuthSessionStore.getState().setAuthenticated(user);

  if (broadcast) {
    publishCrossTabEvent('login');
  }
}

function setUnauthenticated(eventType?: 'logout' | 'session-expired', broadcast = false): void {
  useAuthSessionStore.getState().setUnauthenticated();

  if (eventType && broadcast) {
    publishCrossTabEvent(eventType);
  }
}

function setUnknown(): void {
  useAuthSessionStore.getState().setUnknown();
}

function createCrossTabEvent(type: CrossTabEventType): CrossTabEvent {
  return {
    createdAt: Date.now(),
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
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

  if (event.type === 'logout' || event.type === 'session-expired') {
    setUnauthenticated();
  } else if (event.type === 'login') {
    setUnknown();
  }
}

function initializeCrossTabEvents(): void {
  if (crossTabInitialized || typeof window === 'undefined') {
    return;
  }

  crossTabInitialized = true;

  if (typeof BroadcastChannel === 'function') {
    broadcastChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    broadcastChannel.addEventListener('message', (message: MessageEvent<CrossTabEvent>) => {
      handleCrossTabEvent(message.data);
    });
    return;
  }

  window.addEventListener('storage', (event: StorageEvent) => {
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
  if (typeof window === 'undefined') {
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
  if (typeof window === 'undefined') {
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
  if (typeof window === 'undefined') {
    return true;
  }

  const currentLease = readRefreshLease();

  if (currentLease && currentLease.owner !== TAB_ID && currentLease.expiresAt > Date.now()) {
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
  if (typeof window === 'undefined') {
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
      reject(new Error('Refresh coordination lease expired.'));
    }, timeoutMs);

    const handleEvent = (event: CrossTabEvent) => {
      if (event.type !== 'refresh-succeeded' && event.type !== 'refresh-failed') {
        return;
      }

      window.clearTimeout(timeoutId);
      refreshEventListeners.delete(handleEvent);

      if (event.type === 'refresh-succeeded') {
        resolve();
      } else {
        reject(new Error('Token refresh failed in another browser tab.'));
      }
    };

    refreshEventListeners.add(handleEvent);
  });
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function fetchCurrentUserWithoutRefresh(): Promise<AuthUser | null> {
  try {
    const response = await refreshClient.get<AuthUser>('/auth/me');
    assertAuthUser(response.data);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      return null;
    }

    throw error;
  }
}

async function recoverConcurrentRefresh(): Promise<AuthUser | null> {
  for (const delayMs of CONCURRENT_REFRESH_RECOVERY_DELAYS_MS) {
    if (delayMs > 0) {
      await delay(delayMs);
    }

    const user = await fetchCurrentUserWithoutRefresh();
    if (user) {
      return user;
    }
  }

  return null;
}

function isConcurrentRefreshError(error: unknown): boolean {
  if (!axios.isAxiosError<{ code?: unknown }>(error)) {
    return false;
  }

  return error.response?.data?.code === CONCURRENT_REFRESH_CODE;
}

async function rotateAuthentication(): Promise<void> {
  publishCrossTabEvent('refresh-started');

  try {
    const response = await refreshClient.post<AuthResponse>('/auth/refresh-token');
    assertAuthUser(response.data.user);
    setAuthenticated(response.data.user);
    publishCrossTabEvent('refresh-succeeded');
  } catch (error) {
    if (isConcurrentRefreshError(error)) {
      const recoveredUser = await recoverConcurrentRefresh();

      if (recoveredUser) {
        setAuthenticated(recoveredUser);
        publishCrossTabEvent('refresh-succeeded');
        return;
      }

      publishCrossTabEvent('refresh-failed');
      throw error;
    }

    publishCrossTabEvent('refresh-failed');

    if (!axios.isAxiosError(error) || error.response?.status === 401) {
      setUnauthenticated('session-expired', true);
    }

    throw error;
  }
}

async function refreshWithCrossTabLease(): Promise<void> {
  initializeCrossTabEvents();

  if (typeof window !== 'undefined' && !acquireRefreshLease()) {
    const lease = readRefreshLease();

    if (lease) {
      try {
        await waitForCrossTabRefresh(lease.expiresAt);
        return;
      } catch (error) {
        const recoveredUser = await recoverConcurrentRefresh();

        if (recoveredUser) {
          setAuthenticated(recoveredUser);
          return;
        }

        throw error;
      }
    }
  }

  try {
    const currentUser = await fetchCurrentUserWithoutRefresh();

    if (currentUser) {
      setAuthenticated(currentUser);
      publishCrossTabEvent('refresh-succeeded');
      return;
    }

    await rotateAuthentication();
  } finally {
    releaseRefreshLease();
  }
}

async function refreshAuthentication(): Promise<void> {
  initializeCrossTabEvents();

  if (typeof navigator !== 'undefined' && navigator.locks) {
    await navigator.locks.request(REFRESH_LOCK_NAME, async () => {
      const currentUser = await fetchCurrentUserWithoutRefresh();

      if (currentUser) {
        setAuthenticated(currentUser);
        publishCrossTabEvent('refresh-succeeded');
        return;
      }

      await rotateAuthentication();
    });
    return;
  }

  await refreshWithCrossTabLease();
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequestConfig | undefined;
    const isExcludedEndpoint = AUTH_ENDPOINTS_WITHOUT_REFRESH.some((endpoint) =>
      request?.url?.includes(endpoint),
    );

    if (error.response?.status !== 401 || !request || request._retry || isExcludedEndpoint) {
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

export async function login(input: LoginInput): Promise<AuthUser> {
  const response = await apiClient.post<AuthResponse>('/auth/login', input);
  assertAuthUser(response.data.user);
  setAuthenticated(response.data.user, true);
  return response.data.user;
}

export interface StudentMajor {
  code: string;
  facultyCode: string;
  facultyName?: string;
  id: string;
  name: string;
}

export interface StudentRegistrationInput {
  cohort: string;
  confirmPassword: string;
  email?: string;
  fullName: string;
  majorId: string;
  password: string;
  specialization?: string;
  studentCode: string;
}

export interface StudentRegistrationResponse {
  cohort: string;
  email: string;
  registrationToken: string;
}

export function getStudentMajors(): Promise<StudentMajor[]> {
  return apiClient.get<StudentMajor[]>('/majors').then((response) => response.data);
}

export function registerStudent(
  input: StudentRegistrationInput,
): Promise<StudentRegistrationResponse> {
  return apiClient
    .post<StudentRegistrationResponse>('/auth/student/register', input)
    .then((response) => response.data);
}

export function verifyStudentRegistration(registrationToken: string, otp: string): Promise<void> {
  return apiClient.post('/auth/student/register/verify', { registrationToken, otp });
}

export function resendStudentRegistrationOtp(registrationToken: string): Promise<void> {
  return apiClient.post('/auth/student/register/resend-otp', { registrationToken });
}

export interface VerifyStudentForgotPasswordInput {
  email: string;
  fullName: string;
  studentCode: string;
}

export interface VerifyStudentForgotPasswordResponse {
  email: string;
  resetToken: string;
}

export interface ResetForgotPasswordInput {
  confirmPassword: string;
  password: string;
  resetToken: string;
}

export function verifyStudentForgotPassword(
  input: VerifyStudentForgotPasswordInput,
): Promise<VerifyStudentForgotPasswordResponse> {
  return apiClient
    .post<VerifyStudentForgotPasswordResponse>('/auth/forgot-password/verify-student', input)
    .then((response) => response.data);
}

export function verifyForgotPasswordOtp(input: {
  otp: string;
  resetToken: string;
}): Promise<{ resetToken: string; success: boolean }> {
  return apiClient
    .post<{ resetToken: string; success: boolean }>('/auth/forgot-password/verify-otp', input)
    .then((response) => response.data);
}

export function resendForgotPasswordOtp(input: {
  resetToken: string;
}): Promise<{ success: boolean }> {
  return apiClient
    .post<{ success: boolean }>('/auth/forgot-password/resend-otp', input)
    .then((response) => response.data);
}

export function resetForgotPassword(
  input: ResetForgotPasswordInput,
): Promise<{ message: string; success: boolean }> {
  return apiClient
    .post<{ message: string; success: boolean }>('/auth/forgot-password/reset', input)
    .then((response) => response.data);
}

export interface ChangePasswordInput {
  confirmPassword: string;
  currentPassword: string;
  newPassword: string;
}

export function changePassword(
  input: ChangePasswordInput,
): Promise<{ message: string; success: boolean }> {
  return apiClient
    .post<{ message: string; success: boolean }>('/auth/change-password', input)
    .then((response) => response.data);
}

export async function uploadAvatar(
  file: File,
): Promise<{ avatarUrl: string; message: string; success: boolean }> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiClient.post<{
    avatarUrl: string;
    message: string;
    success: boolean;
  }>('/auth/avatar', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  const session = useAuthSessionStore.getState();
  if (session.user) {
    setAuthenticated({
      ...session.user,
      avatarUrl: response.data.avatarUrl,
    });
  }

  return response.data;
}

export function subscribeToAuthSession(
  listener: Parameters<typeof subscribeToAuthSessionStore>[0],
): () => void {
  initializeCrossTabEvents();
  return subscribeToAuthSessionStore(listener);
}

export function getCurrentUser(forceRefresh = false): Promise<AuthUser> {
  const session = useAuthSessionStore.getState();

  if (
    !forceRefresh &&
    session.status === 'authenticated' &&
    session.user &&
    Date.now() - session.cachedAt < SESSION_CACHE_TTL_MS
  ) {
    return Promise.resolve(session.user);
  }

  if (currentUserRequest) {
    return currentUserRequest;
  }

  const requestRevision = session.revision;
  currentUserRequest = apiClient
    .get<AuthUser>('/auth/me')
    .then((response) => {
      assertAuthUser(response.data);

      if (requestRevision === useAuthSessionStore.getState().revision) {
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
  await apiClient.post('/auth/logout');
  setUnauthenticated('logout', true);
}

export function parseRetryAfterSeconds(value: string | undefined, now = Date.now()): number | null {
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

export { getApiErrorMessage } from '@/lib/api-error';
