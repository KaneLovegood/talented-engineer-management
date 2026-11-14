import { apiClient } from '@/features/auth/api/auth.api';

import {
  componentColors,
  DEFAULT_APPEARANCE_THEME,
  normalizeAppearanceTheme,
} from '../lib/appearance-theme';
import type { AppearanceTheme } from '../types/appearance-theme.types';

export const USER_APPEARANCE_EVENT = 'kstn_user_appearance_updated';
export const userAppearanceStorageKey = (userId: string) => `kstn_user_appearance_v1:${userId}`;
export interface UserAppearanceResponse {
  appearance: AppearanceTheme | null;
}
export interface UserAppearanceUpdate extends UserAppearanceResponse {
  userId: string;
}

export function readCachedUserAppearance(userId: string): AppearanceTheme | null {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(userAppearanceStorageKey(userId)) ?? 'null',
    );
    if (!value || typeof value !== 'object') {
      return null;
    }
    const raw = value as Record<string, unknown>;
    const componentKeys = componentColors(DEFAULT_APPEARANCE_THEME);
    if (
      Object.keys(DEFAULT_APPEARANCE_THEME).some((key) => !(key in componentKeys) && !(key in raw))
    ) {
      return null;
    }
    const theme = normalizeAppearanceTheme(value as Partial<AppearanceTheme>) as unknown as Record<
      string,
      unknown
    >;
    const valid = Object.keys(DEFAULT_APPEARANCE_THEME).every((key) => {
      if (key === 'baseFontSize') {
        return typeof theme[key] === 'number' && theme[key] >= 12 && theme[key] <= 20;
      }
      if (key === 'fontFamily') {
        return (
          typeof theme[key] === 'string' &&
          theme[key].length <= 80 &&
          /^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(theme[key])
        );
      }
      return typeof theme[key] === 'string' && /^#[\da-f]{6}$/i.test(theme[key]);
    });
    return valid ? (theme as unknown as AppearanceTheme) : null;
  } catch {
    return null;
  }
}

export function writeCachedUserAppearance(userId: string, appearance: AppearanceTheme) {
  try {
    localStorage.setItem(userAppearanceStorageKey(userId), JSON.stringify(appearance));
  } catch {
    // Server persistence still works when browser storage is unavailable.
  }
}

export function clearCachedUserAppearance(userId: string) {
  try {
    localStorage.removeItem(userAppearanceStorageKey(userId));
  } catch {
    // Browser storage is optional.
  }
}

export function publishUserAppearance(userId: string, appearance: AppearanceTheme | null) {
  if (appearance) {
    writeCachedUserAppearance(userId, appearance);
  } else {
    clearCachedUserAppearance(userId);
  }
  previewUserAppearance(userId, appearance);
}

export function previewUserAppearance(userId: string, appearance: AppearanceTheme | null) {
  window.dispatchEvent(
    new CustomEvent<UserAppearanceUpdate>(USER_APPEARANCE_EVENT, {
      detail: { userId, appearance },
    }),
  );
}

export async function getMyAppearance(signal?: AbortSignal): Promise<UserAppearanceResponse> {
  const { data } = await apiClient.get<UserAppearanceResponse>('/auth/me/appearance', { signal });
  return { appearance: data.appearance ? normalizeAppearanceTheme(data.appearance) : null };
}

export async function updateMyAppearance(
  appearance: AppearanceTheme,
): Promise<UserAppearanceResponse> {
  return (await apiClient.put<UserAppearanceResponse>('/auth/me/appearance', { appearance })).data;
}

export async function resetMyAppearance(): Promise<UserAppearanceResponse> {
  return (await apiClient.delete<UserAppearanceResponse>('/auth/me/appearance')).data;
}

export async function patchMyAppearance(
  appearance: Partial<AppearanceTheme>,
): Promise<UserAppearanceResponse> {
  const { data } = await apiClient.patch<UserAppearanceResponse>('/auth/me/appearance', {
    appearance,
  });
  return { appearance: data.appearance ? normalizeAppearanceTheme(data.appearance) : null };
}
