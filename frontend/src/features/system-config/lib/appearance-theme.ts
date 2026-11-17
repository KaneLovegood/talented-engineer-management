import type { CSSProperties } from 'react';

import type { AppearanceTheme } from '../types/appearance-theme.types';

export const DEFAULT_APPEARANCE_THEME: AppearanceTheme = {
  buttonBackground: '#0B57D0',
  buttonHover: '#0842A0',
  buttonBorder: '#0B57D0',
  secondaryHover: '#444746',
  secondaryBorder: '#444746',
  sidebarBackground: '#EAF0FA',
  sidebarText: '#444746',
  sidebarHeading: '#0B57D0',
  sidebarActiveBackground: '#D3E3FD',
  sidebarActiveText: '#0B57D0',
  sidebarHover: '#D8E4F7',
  headingColor: '#0B57D0',
  linkColor: '#0B57D0',
  fontFamily: 'Be Vietnam Pro',
  baseFontSize: 16,
  primary: '#0B57D0',
  primaryForeground: '#FFFFFF',
  primaryHover: '#0842A0',
  primarySoft: '#D3E3FD',
  secondary: '#444746',
  secondaryForeground: '#FFFFFF',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#F0F4F9',
  text: '#1F1F1F',
  textMuted: '#444746',
  border: '#D2E3FC',
  tableHeader: '#D3E3FD',
  tableHeaderText: '#041E49',
  tableRowHover: '#F4F8FE',
  toastSuccessBackground: '#E2F4E9',
  toastSuccessText: '#075B35',
  toastSuccessBorder: '#A9D9BA',
  toastInfoBackground: '#EAF3FF',
  toastInfoText: '#174A8B',
  toastInfoBorder: '#B8D2F3',
  toastWarningBackground: '#FFF3E0',
  toastWarningText: '#8B4A00',
  toastWarningBorder: '#F0D09D',
  toastErrorBackground: '#FFEFED',
  toastErrorText: '#A3221A',
  toastErrorBorder: '#F0B7B2',
};

/** Materialize component colors once; subsequent edits never derive other components. */
export function componentColors(
  theme: Pick<
    AppearanceTheme,
    | 'primary'
    | 'primaryHover'
    | 'primarySoft'
    | 'secondary'
    | 'surface'
    | 'textMuted'
    | 'surfaceMuted'
  > & { background?: string },
) {
  const isDark = isDarkBackground(theme.background ?? theme.surface);
  const sidebarBackground = isDark
    ? mixHex(theme.background ?? theme.surface, '#080C12', 0.28)
    : mixHex(theme.surfaceMuted, theme.primarySoft, 0.22);
  const sidebarHover = mixHex(sidebarBackground, theme.primary, isDark ? 0.1 : 0.08);
  const sidebarActiveBackground = isDark
    ? mixHex(theme.primarySoft, theme.primary, 0.14)
    : theme.primarySoft;

  return {
    buttonBackground: theme.primary,
    buttonHover: theme.primaryHover,
    buttonBorder: theme.primary,
    secondaryHover: theme.secondary,
    secondaryBorder: theme.secondary,
    sidebarBackground,
    sidebarText: theme.textMuted,
    sidebarHeading: theme.primary,
    sidebarActiveBackground,
    sidebarActiveText: theme.primary,
    sidebarHover,
    headingColor: theme.primary,
    linkColor: theme.primary,
  };
}

const CSS_VARIABLES: Record<keyof AppearanceTheme, string> = {
  buttonBackground: '--theme-button-bg',
  buttonHover: '--theme-button-hover',
  buttonBorder: '--theme-button-border',
  secondaryHover: '--theme-secondary-hover',
  secondaryBorder: '--theme-secondary-border',
  sidebarBackground: '--theme-sidebar-bg',
  sidebarText: '--theme-sidebar-text',
  sidebarHeading: '--theme-sidebar-heading',
  sidebarActiveBackground: '--theme-sidebar-active-bg',
  sidebarActiveText: '--theme-sidebar-active-text',
  sidebarHover: '--theme-sidebar-hover',
  headingColor: '--theme-heading',
  linkColor: '--theme-link',

  fontFamily: '--theme-font-family',
  baseFontSize: '--theme-base-font-size',
  primary: '--color-accent',
  primaryForeground: '--color-accent-on',
  primaryHover: '--color-accent-strong',
  primarySoft: '--color-accent-soft',
  secondary: '--color-secondary-custom',
  secondaryForeground: '--color-secondary-custom-on',
  background: '--color-bg',
  surface: '--color-surface',
  surfaceMuted: '--color-surface-2',
  text: '--color-fg',
  textMuted: '--color-fg-muted',
  border: '--color-line',
  tableHeader: '--theme-table-header',
  tableHeaderText: '--theme-table-header-text',
  tableRowHover: '--theme-table-row-hover',
  toastSuccessBackground: '--theme-toast-success-bg',
  toastSuccessText: '--theme-toast-success-text',
  toastSuccessBorder: '--theme-toast-success-border',
  toastInfoBackground: '--theme-toast-info-bg',
  toastInfoText: '--theme-toast-info-text',
  toastInfoBorder: '--theme-toast-info-border',
  toastWarningBackground: '--theme-toast-warning-bg',
  toastWarningText: '--theme-toast-warning-text',
  toastWarningBorder: '--theme-toast-warning-border',
  toastErrorBackground: '--theme-toast-error-bg',
  toastErrorText: '--theme-toast-error-text',
  toastErrorBorder: '--theme-toast-error-border',
};

export function normalizeAppearanceTheme(value?: Partial<AppearanceTheme> | null): AppearanceTheme {
  const normalized = { ...DEFAULT_APPEARANCE_THEME, ...(value ?? {}) };
  const derived = componentColors(normalized);
  const migrated = { ...derived, ...value };
  normalized.buttonBackground = migrated.buttonBackground;
  normalized.buttonHover = migrated.buttonHover;
  normalized.buttonBorder = migrated.buttonBorder;
  normalized.secondaryHover = migrated.secondaryHover;
  normalized.secondaryBorder = migrated.secondaryBorder;
  const isDark = isDarkBackground(normalized.background);
  const prevSidebarBg = mixHex(normalized.surfaceMuted, normalized.primarySoft, 0.35);
  const prevSidebarHover = mixHex(prevSidebarBg, normalized.primary, isDark ? 0.12 : 0.1);
  const prevSidebarActiveBg = mixHex(
    normalized.primarySoft,
    normalized.primary,
    isDark ? 0.22 : 0.12,
  );
  const currentSidebarBgUpper = value?.sidebarBackground?.toUpperCase();
  const hasLegacySidebarBg =
    !currentSidebarBgUpper ||
    currentSidebarBgUpper === normalized.surface.toUpperCase() ||
    currentSidebarBgUpper === '#E6EEFA' ||
    currentSidebarBgUpper === '#233347' ||
    currentSidebarBgUpper === prevSidebarBg.toUpperCase();
  normalized.sidebarBackground = hasLegacySidebarBg
    ? derived.sidebarBackground
    : migrated.sidebarBackground;
  normalized.sidebarText = migrated.sidebarText;
  normalized.sidebarHeading = migrated.sidebarHeading;
  const currentActiveBgUpper = value?.sidebarActiveBackground?.toUpperCase();
  normalized.sidebarActiveBackground =
    hasLegacySidebarBg &&
    (!currentActiveBgUpper ||
      currentActiveBgUpper === normalized.primarySoft.toUpperCase() ||
      currentActiveBgUpper === prevSidebarActiveBg.toUpperCase() ||
      currentActiveBgUpper === '#BBD2F8' ||
      currentActiveBgUpper === '#395A87')
      ? derived.sidebarActiveBackground
      : migrated.sidebarActiveBackground;
  normalized.sidebarActiveText = migrated.sidebarActiveText;
  const currentHoverUpper = value?.sidebarHover?.toUpperCase();
  normalized.sidebarHover =
    hasLegacySidebarBg &&
    (!currentHoverUpper ||
      currentHoverUpper === normalized.surfaceMuted.toUpperCase() ||
      currentHoverUpper === prevSidebarHover.toUpperCase() ||
      currentHoverUpper === '#D0DFF6' ||
      currentHoverUpper === '#33455C')
      ? derived.sidebarHover
      : migrated.sidebarHover;
  normalized.headingColor = migrated.headingColor;
  normalized.linkColor = migrated.linkColor;
  if (isDarkBackground(normalized.background)) {
    if (
      !value?.tableHeader ||
      normalized.tableHeader.toUpperCase() === normalized.surface.toUpperCase()
    ) {
      normalized.tableHeader = normalized.primarySoft;
      if (!value?.tableHeaderText || normalized.tableHeaderText.toUpperCase() === '#F1F3F4') {
        normalized.tableHeaderText = '#D3E3FD';
      }
    }
  }
  return normalized;
}

function parseHexChannels(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (!/^[\da-f]{6}$/i.test(clean)) {
    return null;
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHexChannels(hexA);
  const b = parseHexChannels(hexB);
  if (!a || !b) {
    return hexA;
  }
  const weightA = 1 - weightB;
  const toHex = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(a[0] * weightA + b[0] * weightB)}${toHex(a[1] * weightA + b[1] * weightB)}${toHex(a[2] * weightA + b[2] * weightB)}`;
}

function ensureVisibleLineColor(border: string, surface: string, text: string): string {
  if (contrastRatio(border, surface) >= 1.45) {
    return border;
  }
  for (let step = 1; step <= 5; step += 1) {
    const candidate = mixHex(border, text, step * 0.1);
    if (contrastRatio(candidate, surface) >= 1.5) {
      return candidate;
    }
  }
  return mixHex(border, text, 0.5);
}

export function appearanceThemeToCssVariables(
  theme?: Partial<AppearanceTheme> | null,
): CSSProperties {
  const normalized = normalizeAppearanceTheme(theme);
  const visibleLine = ensureVisibleLineColor(
    normalized.border,
    normalized.surface,
    normalized.text,
  );
  const baseEntries = Object.entries(CSS_VARIABLES).map(([key, cssVariable]) => {
    let value: string;
    if (key === 'fontFamily') {
      value = fontFamilyCss(normalized.fontFamily);
    } else if (key === 'baseFontSize') {
      value = `${normalized.baseFontSize}px`;
    } else if (key === 'border') {
      value = visibleLine;
    } else {
      value = String(normalized[key as keyof AppearanceTheme]);
    }
    return [cssVariable, value];
  });

  const driveAliases = [
    [
      '--theme-sheet-bg',
      isDarkBackground(normalized.background)
        ? mixHex(normalized.background, normalized.surface, 0.65)
        : normalized.background,
    ],
    ['--color-line-strong', mixHex(visibleLine, normalized.text, 0.22)],
    ['--color-drive-blue', normalized.primary],
    ['--color-drive-blue-hover', normalized.primaryHover],
    ['--color-drive-blue-container', normalized.primarySoft],
    ['--color-drive-blue-on-container', normalized.primary],
    ['--drive-blue-on', normalized.primaryForeground],
  ];

  return Object.fromEntries([...baseEntries, ...driveAliases]) as CSSProperties;
}

function fontFamilyCss(fontFamily: AppearanceTheme['fontFamily']) {
  if (fontFamily === 'Be Vietnam Pro') {
    return 'var(--font-app), sans-serif';
  }
  if (fontFamily === 'system-ui') {
    return 'system-ui, sans-serif';
  }
  return `'${fontFamily.replaceAll("'", '')}', sans-serif`;
}

const FONT_FAMILY_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u;

export interface GoogleFontSearchResult {
  family: string;
  href: string;
}

export function toTitleCaseFontName(fontFamily: string): string {
  return fontFamily
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b\p{L}/gu, (char) => char.toUpperCase());
}

async function tryFetchGoogleFontCss(
  candidate: string,
  withWeights: boolean,
  signal?: AbortSignal,
): Promise<GoogleFontSearchResult | null> {
  const familyParam = withWeights ? `${candidate}:wght@400;500;600;700` : candidate;
  const params = new URLSearchParams({ family: familyParam, display: 'swap' });
  const href = `https://fonts.googleapis.com/css2?${params.toString()}`;

  try {
    const response = await fetch(href, { signal });
    if (!response.ok) {
      return null;
    }
    const css = await response.text();
    if (!css.includes('@font-face')) {
      return null;
    }
    const canonicalFamily = css.match(/font-family:\s*['"]([^'"]+)['"]/i)?.[1] ?? candidate;
    return { family: canonicalFamily, href };
  } catch (error) {
    if (signal?.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
      throw error;
    }
    return null;
  }
}

export async function searchGoogleFontFamily(
  query: string,
  signal?: AbortSignal,
): Promise<GoogleFontSearchResult | null> {
  const normalized = query.trim().replace(/\s+/g, ' ');
  if (!normalized || normalized.length > 80 || !FONT_FAMILY_PATTERN.test(normalized)) {
    return null;
  }

  const candidates = Array.from(new Set([normalized, toTitleCaseFontName(normalized)]));

  for (const candidate of candidates) {
    const withWeights = await tryFetchGoogleFontCss(candidate, true, signal);
    if (withWeights) {
      return withWeights;
    }
    const basic = await tryFetchGoogleFontCss(candidate, false, signal);
    if (basic) {
      return basic;
    }
  }

  return null;
}

export const SYSTEM_FONTS = new Set([
  'be vietnam pro',
  'arial',
  'georgia',
  'times new roman',
  'tahoma',
  'verdana',
  'courier new',
  'trebuchet ms',
  'impact',
  'comic sans ms',
  'system-ui',
]);

export function isSystemFont(fontFamily: string): boolean {
  return SYSTEM_FONTS.has(fontFamily.trim().toLowerCase());
}

export async function loadGoogleFontFamily(fontFamily: string): Promise<void> {
  const normalized = fontFamily.trim();
  if (!normalized || normalized.length > 80 || !FONT_FAMILY_PATTERN.test(normalized)) {
    throw new Error('Tên font không hợp lệ.');
  }
  if (isSystemFont(normalized)) {
    return;
  }

  const existing = document.querySelector<HTMLLinkElement>(
    `link[data-google-font="${CSS.escape(normalized)}"]`,
  );
  if (existing) {
    return;
  }

  const found = await searchGoogleFontFamily(normalized);
  if (!found) {
    throw new Error('Không tìm thấy font này trên Google Fonts.');
  }

  const existingCanonical = document.querySelector<HTMLLinkElement>(
    `link[data-google-font="${CSS.escape(found.family)}"]`,
  );
  if (!existingCanonical) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = found.href;
    link.dataset.googleFont = found.family;
    document.head.append(link);
  }

  try {
    await document.fonts.load(`16px "${found.family}"`);
  } catch {
    // Không chặn nếu trình duyệt load font bất đồng bộ
  }
}

function isDarkBackground(background?: string | null): boolean {
  const bg = background || '#FFFFFF';
  const clean = bg.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const l = (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
  return l < 0.35;
}

export function isDarkAppearanceTheme(theme?: Partial<AppearanceTheme> | null): boolean {
  return isDarkBackground(normalizeAppearanceTheme(theme).background);
}

export function applyAppearanceTheme(theme?: Partial<AppearanceTheme> | null) {
  const normalized = normalizeAppearanceTheme(theme);
  const variables = appearanceThemeToCssVariables(normalized) as Record<string, string>;
  for (const [name, value] of Object.entries(variables)) {
    document.documentElement.style.setProperty(name, value);
  }

  const isDark = isDarkAppearanceTheme(normalized);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';

  if (!isSystemFont(normalized.fontFamily)) {
    void loadGoogleFontFamily(normalized.fontFamily).catch(() => undefined);
  }
}

/** Clear custom appearance overrides from document root (e.g. on auth routes). */
export function resetAppearanceThemeToDefault() {
  const variables = appearanceThemeToCssVariables(DEFAULT_APPEARANCE_THEME) as Record<
    string,
    string
  >;
  for (const name of Object.keys(variables)) {
    document.documentElement.style.removeProperty(name);
  }
  document.documentElement.classList.remove('dark');
  document.documentElement.style.colorScheme = 'light';
}

export function contrastRatio(foreground: string, background: string) {
  const luminance = (hex: string) => {
    const channels = hex
      .replace('#', '')
      .match(/.{2}/g)
      ?.map((channel) => parseInt(channel, 16) / 255);
    if (channels?.length !== 3 || channels.some(Number.isNaN)) {
      return 0;
    }
    const linear = channels.map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  };

  const values = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
