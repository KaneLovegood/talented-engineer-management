import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  clearCycleCreatedPreference,
  getCycleCreatedPreferenceKey,
  readCycleCreatedPreference,
  writeCycleCreatedPreference,
} from './cycle-created-preference';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    get length() {
      return map.size;
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('cycle-created-preference', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const localStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        addEventListener: () => undefined,
        localStorage,
        removeEventListener: () => undefined,
      },
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
      writable: true,
    });
  });

  it('persists, reads, and clears remembered post-creation choices per user', () => {
    expect(readCycleCreatedPreference('user-1')).toBeNull();

    writeCycleCreatedPreference('user-1', 'ACTIVATE_NOW');
    expect(readCycleCreatedPreference('user-1')).toBe('ACTIVATE_NOW');
    expect(readCycleCreatedPreference('user-2')).toBeNull();

    writeCycleCreatedPreference('user-1', 'EDIT_MORE');
    expect(readCycleCreatedPreference('user-1')).toBe('EDIT_MORE');

    clearCycleCreatedPreference('user-1');
    expect(readCycleCreatedPreference('user-1')).toBeNull();
  });

  it('ignores invalid stored values and empty user ids', () => {
    window.localStorage.setItem(getCycleCreatedPreferenceKey('user-1'), 'INVALID_VALUE');
    expect(readCycleCreatedPreference('user-1')).toBeNull();
    expect(readCycleCreatedPreference(null)).toBeNull();
    expect(readCycleCreatedPreference('')).toBeNull();
  });
});
