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

import {
  apiClient,
  initializeCrossTabEvents,
  setAuthenticated,
  setUnauthenticated,
} from './http-client';

export type { AuthSessionSnapshot } from '@/stores/auth.store';
export { getAuthSessionSnapshot };

const SESSION_CACHE_TTL_MS = 5 * 60_000;

let currentUserRequest: Promise<AuthUser> | null = null;

export async function login(input: LoginInput): Promise<AuthUser> {
  const response = await apiClient.post<AuthResponse>('/auth/login', input);
  assertAuthUser(response.data.user);
  setAuthenticated(response.data.user, true);
  return response.data.user;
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
