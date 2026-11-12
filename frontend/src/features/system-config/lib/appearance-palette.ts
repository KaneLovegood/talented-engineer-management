import type { AppearanceTheme } from '../types/appearance-theme.types';
import { DEFAULT_APPEARANCE_THEME } from './appearance-theme';
import { CHROME_PALETTES, type ChromeColorPreset } from './chrome-palettes-data';

export { CHROME_PALETTES, type ChromeColorPreset };

export type PaletteMode = 'light' | 'dark';

export function detectPaletteMode(theme: AppearanceTheme): PaletteMode {
  const bg = theme.background || '#FFFFFF';
  const [, , lightness] = hexToHsl(bg);
  return lightness < 0.35 ? 'dark' : 'light';
}

/**
 * Xác định preset đang kích hoạt dựa trên primary, primarySoft và bề mặt (surface/background).
 * Đảm bảo phân biệt chính xác giữa các preset dùng chung primary ở Dark mode (ví dụ #A8C7FA).
 */
export function detectActivePresetId(theme: AppearanceTheme, mode: PaletteMode): string | null {
  const norm = (c?: string) => (c ? c.trim().toUpperCase() : '');
  const themePrimary = norm(theme.primary);
  const themeSoft = norm(theme.primarySoft);
  const themeSurface = norm(theme.surface);
  const themeBg = norm(theme.background);

  const matched = CHROME_PALETTES.find((p) => {
    if (mode === 'dark') {
      const conf = p.dark;
      const primaryMatch = norm(conf.primary) === themePrimary;
      const softMatch = norm(conf.primarySoft) === themeSoft;
      const surfaceMatch = norm(conf.surface) === themeSurface || norm(conf.background) === themeBg;
      return primaryMatch && (softMatch || surfaceMatch);
    }
    const conf = p.light;
    return norm(conf.primary) === themePrimary && norm(conf.primarySoft) === themeSoft;
  });

  return matched ? matched.id : null;
}

/** Áp dụng một preset Google Chrome chuẩn cho giao diện */
export function applyChromePreset(
  presetId: string,
  mode: PaletteMode,
  base: AppearanceTheme = DEFAULT_APPEARANCE_THEME,
): AppearanceTheme {
  const preset = CHROME_PALETTES.find((p) => p.id === presetId) ?? CHROME_PALETTES[0];
  if (mode === 'dark') {
    const conf = preset.dark;
    return {
      ...base,
      primary: conf.primary,
      primaryForeground: '#041E49',
      primaryHover: conf.primaryHover,
      primarySoft: conf.primarySoft,
      secondary: '#9AA0A6',
      secondaryForeground: '#101418',
      background: conf.background,
      surface: conf.surface,
      surfaceMuted: conf.surfaceMuted,
      text: '#F1F3F4',
      textMuted: '#9AA0A6',
      border: conf.border,
      tableHeader: conf.tableHeader ?? conf.surface,
      tableHeaderText: conf.tableHeaderText ?? '#F1F3F4',
      tableRowHover: conf.surfaceMuted,
      toastSuccessBackground: '#12301F',
      toastSuccessText: '#A9E6C1',
      toastSuccessBorder: '#256B43',
      toastInfoBackground: '#14283F',
      toastInfoText: '#B3D3F7',
      toastInfoBorder: '#2B5A91',
      toastWarningBackground: '#3A2A10',
      toastWarningText: '#F5D49A',
      toastWarningBorder: '#8A6420',
      toastErrorBackground: '#3E1815',
      toastErrorText: '#F7B9B3',
      toastErrorBorder: '#93332C',
    };
  }

  const conf = preset.light;
  return {
    ...base,
    primary: conf.primary,
    primaryForeground: '#FFFFFF',
    primaryHover: conf.primaryHover,
    primarySoft: conf.primarySoft,
    secondary: '#444746',
    secondaryForeground: '#FFFFFF',
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceMuted: conf.surfaceMuted,
    text: '#1F1F1F',
    textMuted: '#444746',
    border: conf.border,
    tableHeader: conf.tableHeader,
    tableHeaderText: conf.tableHeaderText,
    tableRowHover: conf.tableRowHover,
    toastSuccessBackground: DEFAULT_APPEARANCE_THEME.toastSuccessBackground,
    toastSuccessText: DEFAULT_APPEARANCE_THEME.toastSuccessText,
    toastSuccessBorder: DEFAULT_APPEARANCE_THEME.toastSuccessBorder,
    toastInfoBackground: DEFAULT_APPEARANCE_THEME.toastInfoBackground,
    toastInfoText: DEFAULT_APPEARANCE_THEME.toastInfoText,
    toastInfoBorder: DEFAULT_APPEARANCE_THEME.toastInfoBorder,
    toastWarningBackground: DEFAULT_APPEARANCE_THEME.toastWarningBackground,
    toastWarningText: DEFAULT_APPEARANCE_THEME.toastWarningText,
    toastWarningBorder: DEFAULT_APPEARANCE_THEME.toastWarningBorder,
    toastErrorBackground: DEFAULT_APPEARANCE_THEME.toastErrorBackground,
    toastErrorText: DEFAULT_APPEARANCE_THEME.toastErrorText,
    toastErrorBorder: DEFAULT_APPEARANCE_THEME.toastErrorBorder,
  };
}

/** Tự sinh theme từ mã màu tùy chọn (pipette picker) theo phong cách Material You */
export function buildThemeFromSeed(
  seed: string,
  mode: PaletteMode,
  base: AppearanceTheme = DEFAULT_APPEARANCE_THEME,
): AppearanceTheme {
  const match = CHROME_PALETTES.find((p) => p.seed.toUpperCase() === seed.toUpperCase());
  if (match) {
    return applyChromePreset(match.id, mode, base);
  }

  const [h, s] = hexToHsl(seed);
  if (mode === 'dark') {
    const bg = hsl(h, 0.15, 0.08);
    const surface = hsl(h, 0.15, 0.14);
    const surfaceMuted = hsl(h, 0.2, 0.18);
    return {
      ...base,
      primary: hsl(h, Math.max(s, 0.5), 0.75),
      primaryForeground: '#041E49',
      primaryHover: hsl(h, Math.max(s, 0.5), 0.82),
      primarySoft: hsl(h, s * 0.5, 0.22),
      secondary: '#9AA0A6',
      secondaryForeground: '#101418',
      background: bg,
      surface,
      surfaceMuted,
      text: '#F1F3F4',
      textMuted: '#9AA0A6',
      border: hsl(h, 0.1, 0.24),
      tableHeader: surface,
      tableHeaderText: '#F1F3F4',
      tableRowHover: surfaceMuted,
      toastSuccessBackground: '#12301F',
      toastSuccessText: '#A9E6C1',
      toastSuccessBorder: '#256B43',
      toastInfoBackground: '#14283F',
      toastInfoText: '#B3D3F7',
      toastInfoBorder: '#2B5A91',
      toastWarningBackground: '#3A2A10',
      toastWarningText: '#F5D49A',
      toastWarningBorder: '#8A6420',
      toastErrorBackground: '#3E1815',
      toastErrorText: '#F7B9B3',
      toastErrorBorder: '#93332C',
    };
  }

  // Chế độ Sáng: Tonal Pastel Container rõ nét, không bị chìm hay biến thành nền tối
  const tableHeader = hsl(h, Math.min(s, 0.65), 0.9);
  const tableHeaderText = hsl(h, 0.8, 0.16);
  const surfaceMuted = hsl(h, 0.15, 0.96);
  const primarySoft = hsl(h, Math.min(s, 0.65), 0.9);
  return {
    ...base,
    primary: hsl(h, Math.max(s, 0.6), 0.42),
    primaryForeground: '#FFFFFF',
    primaryHover: hsl(h, Math.max(s, 0.6), 0.35),
    primarySoft,
    secondary: '#444746',
    secondaryForeground: '#FFFFFF',
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceMuted,
    text: '#1F1F1F',
    textMuted: '#444746',
    border: hsl(h, Math.min(s, 0.4), 0.82),
    tableHeader,
    tableHeaderText,
    tableRowHover: hsl(h, Math.min(s, 0.4), 0.96),
    toastSuccessBackground: DEFAULT_APPEARANCE_THEME.toastSuccessBackground,
    toastSuccessText: DEFAULT_APPEARANCE_THEME.toastSuccessText,
    toastSuccessBorder: DEFAULT_APPEARANCE_THEME.toastSuccessBorder,
    toastInfoBackground: DEFAULT_APPEARANCE_THEME.toastInfoBackground,
    toastInfoText: DEFAULT_APPEARANCE_THEME.toastInfoText,
    toastInfoBorder: DEFAULT_APPEARANCE_THEME.toastInfoBorder,
    toastWarningBackground: DEFAULT_APPEARANCE_THEME.toastWarningBackground,
    toastWarningText: DEFAULT_APPEARANCE_THEME.toastWarningText,
    toastWarningBorder: DEFAULT_APPEARANCE_THEME.toastWarningBorder,
    toastErrorBackground: DEFAULT_APPEARANCE_THEME.toastErrorBackground,
    toastErrorText: DEFAULT_APPEARANCE_THEME.toastErrorText,
    toastErrorBorder: DEFAULT_APPEARANCE_THEME.toastErrorBorder,
  };
}

export function hexToHsl(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) {
    return [0, 0, l];
  }
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) {
    h = ((g - b) / d) % 6;
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  return [(h * 60 + 360) % 360, s, l];
}

export function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}
