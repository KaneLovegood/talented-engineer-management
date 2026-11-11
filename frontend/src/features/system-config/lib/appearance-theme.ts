import type { CSSProperties } from 'react';

import type { AppearanceTheme } from '../types/appearance-theme.types';

export const DEFAULT_APPEARANCE_THEME: AppearanceTheme = {
  fontFamily: 'Be Vietnam Pro',
  baseFontSize: 16,
  primary: '#002B6B',
  primaryForeground: '#FFFFFF',
  primaryHover: '#1A428A',
  primarySoft: '#D9E2FF',
  secondary: '#4D6265',
  secondaryForeground: '#FFFFFF',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#F2F4F7',
  text: '#191C1E',
  textMuted: '#434651',
  border: '#E2E8F0',
  tableHeader: '#002B6B',
  tableHeaderText: '#FFFFFF',
  tableRowHover: '#F2F4F7',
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

const CSS_VARIABLES: Record<keyof AppearanceTheme, string> = {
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
  if (normalized.background.toUpperCase() === '#F7F9FC') {
    normalized.background = '#FFFFFF';
  }
  return normalized;
}

export function appearanceThemeToCssVariables(
  theme?: Partial<AppearanceTheme> | null,
): CSSProperties {
  const normalized = normalizeAppearanceTheme(theme);
  return Object.fromEntries(
    Object.entries(CSS_VARIABLES).map(([key, cssVariable]) => [
      cssVariable,
      key === 'fontFamily'
        ? fontFamilyCss(normalized.fontFamily)
        : key === 'baseFontSize'
          ? `${normalized.baseFontSize}px`
          : normalized[key as keyof AppearanceTheme],
    ]),
  ) as CSSProperties;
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

export async function loadGoogleFontFamily(fontFamily: string): Promise<void> {
  const normalized = fontFamily.trim();
  if (
    !normalized ||
    normalized.length > 80 ||
    !/^[\p{L}\p{N}][\p{L}\p{N} .'-]*$/u.test(normalized)
  ) {
    throw new Error('Tên font không hợp lệ.');
  }
  const systemFonts = new Set(['Be Vietnam Pro', 'Arial', 'Georgia', 'system-ui']);
  if (systemFonts.has(normalized)) {
    return;
  }

  const params = new URLSearchParams({ family: normalized, display: 'swap' });
  const href = `https://fonts.googleapis.com/css2?${params.toString()}`;
  const response = await fetch(href);
  const css = await response.text();
  if (!response.ok || !css.includes('@font-face')) {
    throw new Error('Không tìm thấy font này trên Google Fonts.');
  }

  const existing = document.querySelector<HTMLLinkElement>(
    `link[data-google-font="${CSS.escape(normalized)}"]`,
  );
  if (existing) {
    return;
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.googleFont = normalized;
  document.head.append(link);
  await document.fonts.load(`16px "${normalized}"`);
}

export function applyAppearanceTheme(theme?: Partial<AppearanceTheme> | null) {
  const variables = appearanceThemeToCssVariables(theme) as Record<string, string>;
  for (const [name, value] of Object.entries(variables)) {
    document.documentElement.style.setProperty(name, value);
  }
  if (
    !['Be Vietnam Pro', 'Arial', 'Georgia', 'system-ui'].includes(
      normalizeAppearanceTheme(theme).fontFamily,
    )
  ) {
    void loadGoogleFontFamily(normalizeAppearanceTheme(theme).fontFamily).catch(() => undefined);
  }
}

export function contrastRatio(foreground: string, background: string) {
  const luminance = (hex: string) => {
    const channels = hex
      .replace('#', '')
      .match(/.{2}/g)
      ?.map((channel) => parseInt(channel, 16) / 255);
    if (!channels || channels.length !== 3 || channels.some(Number.isNaN)) {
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
