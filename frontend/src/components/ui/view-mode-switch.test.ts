// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  DRIVE_VIEW_MODE_STORAGE_KEY,
  getStoredViewMode,
  usePersistentViewMode,
  type ViewMode,
} from '@/components/ui/view-mode-switch';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function ViewModeProbe({
  defaultMode = 'list',
  storageKey,
  testId,
}: {
  defaultMode?: ViewMode;
  storageKey: string;
  testId: string;
}) {
  const [mode, setMode] = usePersistentViewMode(storageKey, defaultMode);

  return createElement(
    'div',
    { 'data-testid': testId },
    createElement('span', { 'data-testid': `${testId}-value` }, mode),
    createElement(
      'button',
      { 'data-testid': `${testId}-grid`, onClick: () => setMode('grid'), type: 'button' },
      'grid',
    ),
    createElement(
      'button',
      { 'data-testid': `${testId}-list`, onClick: () => setMode('list'), type: 'button' },
      'list',
    ),
  );
}

describe('usePersistentViewMode storage key isolation', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
    window.localStorage.clear();
  });

  it('isolates faculties and majors view mode keys without writing to global key', async () => {
    await act(async () => {
      root?.render(
        createElement(
          'div',
          null,
          createElement(ViewModeProbe, {
            storageKey: 'kstn_view_mode_faculties',
            testId: 'faculties',
          }),
          createElement(ViewModeProbe, {
            storageKey: 'kstn_view_mode_majors_lecturers',
            testId: 'majors',
          }),
        ),
      );
    });

    const facultiesValue = () =>
      container.querySelector('[data-testid="faculties-value"]')?.textContent;
    const majorsValue = () => container.querySelector('[data-testid="majors-value"]')?.textContent;

    expect(facultiesValue()).toBe('list');
    expect(majorsValue()).toBe('list');

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="faculties-grid"]')?.click();
    });

    expect(facultiesValue()).toBe('grid');
    expect(majorsValue()).toBe('list');
    expect(window.localStorage.getItem('kstn_view_mode_faculties')).toBe('grid');
    expect(window.localStorage.getItem('kstn_view_mode_majors_lecturers')).toBeNull();
    expect(window.localStorage.getItem(DRIVE_VIEW_MODE_STORAGE_KEY)).toBeNull();
  });

  it('ignores global fallback key when reading an unset per-page storage key', () => {
    window.localStorage.setItem(DRIVE_VIEW_MODE_STORAGE_KEY, 'grid');
    expect(getStoredViewMode('kstn_view_mode_majors_lecturers', 'list')).toBe('list');
  });

  it('syncs subscribers sharing the same key and handles storage events only for that key', async () => {
    window.localStorage.setItem('kstn_view_mode_faculties', 'grid');

    await act(async () => {
      root?.render(
        createElement(
          'div',
          null,
          createElement(ViewModeProbe, {
            storageKey: 'kstn_view_mode_scoring',
            testId: 'scoring-a',
          }),
          createElement(ViewModeProbe, {
            storageKey: 'kstn_view_mode_scoring',
            testId: 'scoring-b',
          }),
          createElement(ViewModeProbe, {
            storageKey: 'kstn_view_mode_faculties',
            testId: 'faculties',
          }),
        ),
      );
    });

    const val = (id: string) => container.querySelector(`[data-testid="${id}-value"]`)?.textContent;

    expect(val('scoring-a')).toBe('list');
    expect(val('scoring-b')).toBe('list');
    expect(val('faculties')).toBe('grid');

    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="scoring-a-grid"]')?.click();
    });

    expect(val('scoring-a')).toBe('grid');
    expect(val('scoring-b')).toBe('grid');
    expect(val('faculties')).toBe('grid');

    await act(async () => {
      window.localStorage.setItem('kstn_view_mode_scoring', 'list');
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'kstn_view_mode_scoring',
          newValue: 'list',
        }),
      );
    });

    expect(val('scoring-a')).toBe('list');
    expect(val('scoring-b')).toBe('list');
    expect(val('faculties')).toBe('grid');
    expect(window.localStorage.getItem('kstn_view_mode_faculties')).toBe('grid');
  });
});
