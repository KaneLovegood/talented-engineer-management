import { beforeEach, describe, expect, it } from 'vitest';

import { useUiStore } from './ui.store';

describe('useUiStore', () => {
  beforeEach(() => {
    useUiStore.setState({ isBottomNavHidden: false });
  });

  it('initializes with isBottomNavHidden as false', () => {
    expect(useUiStore.getState().isBottomNavHidden).toBe(false);
  });

  it('updates isBottomNavHidden correctly', () => {
    useUiStore.getState().setBottomNavHidden(true);
    expect(useUiStore.getState().isBottomNavHidden).toBe(true);

    useUiStore.getState().setBottomNavHidden(false);
    expect(useUiStore.getState().isBottomNavHidden).toBe(false);
  });
});
