import { describe, expect, it } from 'vitest';

import {
  COMPANION_EXPANDED_WIDTH,
  COMPANION_RAIL_WIDTH,
  getCompanionWidth,
} from './companion-width';

describe('getCompanionWidth', () => {
  it('returns 0px when rail is hidden regardless of activeTool', () => {
    expect(getCompanionWidth({ isRailHidden: true, activeTool: null })).toBe('0px');
    expect(getCompanionWidth({ isRailHidden: true, activeTool: 'notes' })).toBe('0px');
  });

  it('returns COMPANION_RAIL_WIDTH (3.5rem) when rail is visible and drawer is closed', () => {
    expect(getCompanionWidth({ isRailHidden: false, activeTool: null })).toBe(COMPANION_RAIL_WIDTH);
  });

  it('returns COMPANION_EXPANDED_WIDTH (26rem) when rail is visible and drawer is open', () => {
    expect(getCompanionWidth({ isRailHidden: false, activeTool: 'calendar' })).toBe(
      COMPANION_EXPANDED_WIDTH,
    );
    expect(getCompanionWidth({ isRailHidden: false, activeTool: 'tasks' })).toBe(
      COMPANION_EXPANDED_WIDTH,
    );
  });
});
