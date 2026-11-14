import { describe, expect, it } from 'vitest';

import { applyChromePreset } from './appearance-palette';
import {
  appearanceThemeToCssVariables,
  DEFAULT_APPEARANCE_THEME,
  normalizeAppearanceTheme,
} from './appearance-theme';

describe('component appearance isolation', () => {
  it('changes button color without changing sidebar or heading colors', () => {
    const before = appearanceThemeToCssVariables(DEFAULT_APPEARANCE_THEME);
    const after = appearanceThemeToCssVariables({
      ...DEFAULT_APPEARANCE_THEME,
      buttonBackground: '#FF0000',
    } as never);
    expect(after).toHaveProperty('--theme-button-bg', '#FF0000');
    expect(after).toHaveProperty(
      '--theme-sidebar-heading',
      (before as Record<string, string>)['--theme-sidebar-heading'],
    );
    expect(after).toHaveProperty(
      '--theme-heading',
      (before as Record<string, string>)['--theme-heading'],
    );
    expect(after).toHaveProperty('--color-accent', DEFAULT_APPEARANCE_THEME.primary);
  });

  it('fills new fields from legacy values without discarding old preferences', () => {
    const theme = normalizeAppearanceTheme({ primary: '#123456', surface: '#AABBCC' });
    expect(theme).toHaveProperty('buttonBackground', '#123456');
    expect(theme).toHaveProperty('sidebarHeading', '#123456');
    expect(theme).toHaveProperty('sidebarBackground', '#AABBCC');
  });

  it('replaces customized component colors when choosing a preset while retaining typography', () => {
    const base = {
      ...DEFAULT_APPEARANCE_THEME,
      fontFamily: 'Inter',
      buttonBackground: '#FF0000',
      sidebarHeading: '#00FF00',
    };
    const theme = applyChromePreset('default', 'dark', base);
    expect(theme).toHaveProperty('buttonBackground', theme.primary);
    expect(theme).toHaveProperty('sidebarHeading', theme.primary);
    expect(theme.fontFamily).toBe('Inter');
  });
});
