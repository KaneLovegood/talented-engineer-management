// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/features/auth/api/auth.api';
import type { AuthUser } from '@/features/auth/types/auth.types';
import { useAuthSessionStore } from '@/stores/auth.store';

import {
  publishUserAppearance,
  userAppearanceStorageKey,
  writeCachedUserAppearance,
} from '../api/user-appearance.api';
import type * as AppearanceThemeModule from '../lib/appearance-theme';
import { applyAppearanceTheme, DEFAULT_APPEARANCE_THEME } from '../lib/appearance-theme';
import { AppearanceThemeSync } from './appearance-theme-sync';

vi.mock('@/features/auth/api/auth.api', () => ({ apiClient: { get: vi.fn() } }));
vi.mock('../lib/appearance-theme', async (original) => ({
  ...(await original<typeof AppearanceThemeModule>()),
  applyAppearanceTheme: vi.fn(),
}));

const themeA = { ...DEFAULT_APPEARANCE_THEME, primary: '#AA0000' };
const themeB = { ...DEFAULT_APPEARANCE_THEME, primary: '#00BB00' };
const user = (id: string) => ({ id }) as AuthUser;
let root: Root;

describe('appearance session synchronization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useAuthSessionStore.getState().setUnauthenticated();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    );
    vi.mocked(apiClient.get).mockImplementation(() => new Promise(() => {}));
    root = createRoot(document.createElement('div'));
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  });
  const mount = async () => {
    await act(async () =>
      root.render(createElement(AppearanceThemeSync, { defaultTheme: DEFAULT_APPEARANCE_THEME })),
    );
  };

  it('switches accounts and restores the default on logout without reusing another account cache', async () => {
    writeCachedUserAppearance('a', themeA);
    useAuthSessionStore.getState().setAuthenticated(user('a'));
    await mount();
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(themeA);
    await act(async () => useAuthSessionStore.getState().setAuthenticated(user('b')));
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(DEFAULT_APPEARANCE_THEME);
    await act(async () => publishUserAppearance('b', themeB));
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(themeB);
    await act(async () => useAuthSessionStore.getState().setUnauthenticated());
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(DEFAULT_APPEARANCE_THEME);
  });

  it('ignores a late response from the previous account', async () => {
    let resolveA!: (value: { data: { appearance: typeof themeA } }) => void;
    vi.mocked(apiClient.get).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveA = resolve;
        }),
    );
    useAuthSessionStore.getState().setAuthenticated(user('a'));
    await mount();
    await act(async () => useAuthSessionStore.getState().setAuthenticated(user('b')));
    await act(async () => resolveA({ data: { appearance: themeA } }));
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(DEFAULT_APPEARANCE_THEME);
  });

  it('synchronizes only the current account storage and handles resets', async () => {
    useAuthSessionStore.getState().setAuthenticated(user('a'));
    await mount();
    writeCachedUserAppearance('a', themeA);
    await act(async () => {
      window.dispatchEvent(new StorageEvent('storage', { key: userAppearanceStorageKey('a') }));
    });
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(themeA);
    await act(async () => publishUserAppearance('b', themeB));
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(themeA);
    await act(async () => publishUserAppearance('a', null));
    expect(applyAppearanceTheme).toHaveBeenLastCalledWith(DEFAULT_APPEARANCE_THEME);
  });
});
