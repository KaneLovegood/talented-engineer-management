// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_APPEARANCE_THEME } from '../lib/appearance-theme';
import {
  clearCachedUserAppearance,
  publishUserAppearance,
  readCachedUserAppearance,
  USER_APPEARANCE_EVENT,
  userAppearanceStorageKey,
  writeCachedUserAppearance,
} from './user-appearance.api';

vi.mock('@/features/auth/api/auth.api', () => ({ apiClient: {} }));

describe('personal appearance cache', () => {
  beforeEach(() => localStorage.clear());

  it('isolates accounts and only clears the account being reset', () => {
    const a = { ...DEFAULT_APPEARANCE_THEME, primary: '#FF0000' };
    const b = { ...DEFAULT_APPEARANCE_THEME, primary: '#00FF00' };
    writeCachedUserAppearance('a', a);
    expect(readCachedUserAppearance('b')).toBeNull();
    writeCachedUserAppearance('b', b);
    clearCachedUserAppearance('a');
    expect(readCachedUserAppearance('a')).toBeNull();
    expect(readCachedUserAppearance('b')).toEqual(b);
  });

  it('ignores malformed and incomplete cached themes', () => {
    for (const value of ['invalid', '{}', '{"primary":"red"}', '[]']) {
      localStorage.setItem(userAppearanceStorageKey('a'), value);
      expect(readCachedUserAppearance('a')).toBeNull();
    }
  });

  it('publishes saves and resets with the owning account', () => {
    const listener = vi.fn();
    window.addEventListener(USER_APPEARANCE_EVENT, listener);
    publishUserAppearance('a', DEFAULT_APPEARANCE_THEME);
    expect(listener.mock.calls[0][0].detail).toEqual({
      userId: 'a',
      appearance: DEFAULT_APPEARANCE_THEME,
    });
    publishUserAppearance('a', null);
    expect(readCachedUserAppearance('a')).toBeNull();
    expect(listener.mock.calls[1][0].detail).toEqual({ userId: 'a', appearance: null });
    window.removeEventListener(USER_APPEARANCE_EVENT, listener);
  });

  it('continues when browser storage is denied', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() => writeCachedUserAppearance('a', DEFAULT_APPEARANCE_THEME)).not.toThrow();
    set.mockRestore();
  });
});
