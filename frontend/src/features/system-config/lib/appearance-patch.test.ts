import { describe, expect, it } from 'vitest';

import { appearancePatch, retainWantedPatch } from './appearance-patch';
import { DEFAULT_APPEARANCE_THEME } from './appearance-theme';

describe('appearance change intent', () => {
  it('does not retry a failed older color over a newer queued edit', () => {
    expect(
      retainWantedPatch(
        { buttonBackground: '#FF0000', sidebarHeading: '#008800' },
        {
          ...DEFAULT_APPEARANCE_THEME,
          buttonBackground: '#0000FF',
          sidebarHeading: '#008800',
        },
      ),
    ).toEqual({ sidebarHeading: '#008800' });
  });
  it('sends only the manually edited field', () => {
    const next = { ...DEFAULT_APPEARANCE_THEME, buttonBackground: '#FF0000' };
    expect(appearancePatch(DEFAULT_APPEARANCE_THEME, next)).toEqual({
      buttonBackground: '#FF0000',
    });
  });
  it('sends all palette fields on preset selection without replacing unchanged typography', () => {
    const patch = appearancePatch(DEFAULT_APPEARANCE_THEME, DEFAULT_APPEARANCE_THEME, true);
    expect(patch).toHaveProperty('sidebarHeading');
    expect(patch).toHaveProperty('buttonBackground');
    expect(patch).not.toHaveProperty('fontFamily');
    expect(patch).not.toHaveProperty('baseFontSize');
  });
});
