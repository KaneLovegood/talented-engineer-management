import { describe, expect, it } from 'vitest';

import { applyChromePreset, CHROME_PALETTES, detectActivePresetId } from './appearance-palette';
import {
  appearanceThemeToCssVariables,
  contrastRatio,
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
    expect(theme.sidebarBackground).not.toBe('#AABBCC');

    const customTheme = normalizeAppearanceTheme({
      primary: '#123456',
      surface: '#AABBCC',
      sidebarBackground: '#112233',
    });
    expect(customTheme).toHaveProperty('sidebarBackground', '#112233');
  });

  it('derives sidebarBackground distinct from background and surface across all light and dark presets', () => {
    for (const preset of CHROME_PALETTES) {
      for (const mode of ['light', 'dark'] as const) {
        const theme = applyChromePreset(preset.id, mode);
        expect(theme.sidebarBackground.toUpperCase()).not.toBe(theme.background.toUpperCase());
        expect(theme.sidebarBackground.toUpperCase()).not.toBe(theme.surface.toUpperCase());
        expect(detectActivePresetId(normalizeAppearanceTheme(theme), mode)).toBe(preset.id);
      }
    }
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

  it('ensures dark mode table header retains distinct theme color instead of blending into surface', () => {
    const darkTheme = applyChromePreset('chrome-blue', 'dark');
    expect(darkTheme.tableHeader).not.toBe(darkTheme.surface);
    expect(darkTheme.tableHeader.toUpperCase()).toBe(darkTheme.primarySoft.toUpperCase());
    expect(darkTheme.tableHeaderText).toBe('#D3E3FD');
  });

  it('heals dark theme when tableHeader matches surface or is unset', () => {
    const healed = normalizeAppearanceTheme({
      background: '#131920',
      surface: '#1E242B',
      primarySoft: '#1A3B66',
      tableHeader: '#1E242B',
    });
    expect(healed.tableHeader).toBe('#1A3B66');
    expect(healed.tableHeaderText).toBe('#D3E3FD');
  });

  it('ensures --color-line and --color-line-strong retain visible contrast in light and dark modes', () => {
    const lightVars = appearanceThemeToCssVariables(DEFAULT_APPEARANCE_THEME) as Record<
      string,
      string
    >;
    expect(
      contrastRatio(lightVars['--color-line'], lightVars['--color-surface']),
    ).toBeGreaterThanOrEqual(1.45);
    expect(
      contrastRatio(lightVars['--color-line-strong'], lightVars['--color-surface']),
    ).toBeGreaterThan(contrastRatio(lightVars['--color-line'], lightVars['--color-surface']));

    const legacyDarkVars = appearanceThemeToCssVariables({
      background: '#131920',
      surface: '#1E242B',
      text: '#F1F3F4',
      border: '#2A313C',
    }) as Record<string, string>;
    expect(
      contrastRatio(legacyDarkVars['--color-line'], legacyDarkVars['--color-surface']),
    ).toBeGreaterThanOrEqual(1.45);
    expect(
      contrastRatio(legacyDarkVars['--color-line-strong'], legacyDarkVars['--color-surface']),
    ).toBeGreaterThan(
      contrastRatio(legacyDarkVars['--color-line'], legacyDarkVars['--color-surface']),
    );

    const darkPresetVars = appearanceThemeToCssVariables(
      applyChromePreset('chrome-blue', 'dark'),
    ) as Record<string, string>;
    expect(
      contrastRatio(darkPresetVars['--color-line'], darkPresetVars['--color-surface']),
    ).toBeGreaterThanOrEqual(1.45);
  });
});
