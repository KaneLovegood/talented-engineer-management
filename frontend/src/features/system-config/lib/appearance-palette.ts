import type { AppearanceTheme } from '../types/appearance-theme.types';
import { contrastRatio, DEFAULT_APPEARANCE_THEME } from './appearance-theme';

export type PaletteMode = 'light' | 'dark';

export function detectPaletteMode(theme: AppearanceTheme): PaletteMode {
  const bgLuminance = hexToHsl(theme.background || '#FFFFFF')[2];
  return bgLuminance < 0.35 ? 'dark' : 'light';
}

export function detectActiveSeed(theme: AppearanceTheme, mode: PaletteMode): string | null {
  const match = PALETTE_PRESETS.find((preset) => {
    const candidate = buildThemeFromSeed(preset.seed, mode, theme);
    return candidate.primary === theme.primary;
  });
  return match ? match.seed : null;
}

export interface PalettePreset {
  label: string;
  seed: string;
}

/** Bảng màu gợi ý, mô phỏng bộ chọn màu giao diện của Chrome. */
export const PALETTE_PRESETS: PalettePreset[] = [
  { label: 'Xanh dương', seed: '#0B57D0' },
  { label: 'Xám', seed: '#5F6368' },
  { label: 'Xanh navy', seed: '#1F4E8C' },
  { label: 'Xanh xám', seed: '#44546F' },
  { label: 'Xanh đá', seed: '#455A64' },
  { label: 'Xanh ngọc', seed: '#00695C' },
  { label: 'Xanh lá', seed: '#2E7D32' },
  { label: 'Xanh rêu', seed: '#4F6B3A' },
  { label: 'Vàng', seed: '#9A7D0A' },
  { label: 'Cam', seed: '#B8560B' },
  { label: 'Nâu', seed: '#6D4C41' },
  { label: 'Hồng đỏ', seed: '#B0305A' },
  { label: 'Đỏ', seed: '#B3261E' },
  { label: 'Tím', seed: '#7B3F96' },
  { label: 'Chàm', seed: '#4E3FA0' },
  { label: 'Hồng', seed: '#A8326F' },
];

const DARK_TOASTS: Pick<
  AppearanceTheme,
  | 'toastSuccessBackground'
  | 'toastSuccessText'
  | 'toastSuccessBorder'
  | 'toastInfoBackground'
  | 'toastInfoText'
  | 'toastInfoBorder'
  | 'toastWarningBackground'
  | 'toastWarningText'
  | 'toastWarningBorder'
  | 'toastErrorBackground'
  | 'toastErrorText'
  | 'toastErrorBorder'
> = {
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

function hexToHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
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

function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

/** Tạo bộ màu hệ thống (giữ nguyên font) từ một màu gốc và chế độ sáng/tối. */
export function buildThemeFromSeed(
  seed: string,
  mode: PaletteMode,
  base: AppearanceTheme = DEFAULT_APPEARANCE_THEME,
): AppearanceTheme {
  const [h, rawS] = hexToHsl(seed);
  const s = rawS;
  const tint = Math.min(s, 0.3);

  if (mode === 'dark') {
    const surfaceMuted = hsl(h, tint * 0.6, 0.16);
    const tableRowHover = hsl(h, tint * 0.7, 0.21);
    return {
      ...base,
      ...DARK_TOASTS,
      primary: hsl(h, Math.max(s, 0.35), 0.75),
      primaryForeground: hsl(h, 0.5, 0.1),
      primaryHover: hsl(h, Math.max(s, 0.35), 0.82),
      primarySoft: hsl(h, s * 0.5, 0.24),
      secondary: hsl(h, 0.2, 0.7),
      secondaryForeground: hsl(h, 0.4, 0.1),
      background: hsl(h, tint * 0.5, 0.08),
      surface: hsl(h, tint * 0.5, 0.12),
      surfaceMuted,
      text: hsl(h, 0.1, 0.93),
      textMuted: hsl(h, 0.1, 0.75),
      border: hsl(h, tint * 0.4, 0.26),
      tableHeader: hsl(h, s * 0.6, 0.26),
      tableHeaderText: hsl(h, 0.1, 0.96),
      tableRowHover,
    };
  }

  let lightness = hexToHsl(seed)[2];
  let primary = seed.toUpperCase();
  while (contrastRatio('#FFFFFF', primary) < 4.5 && lightness > 0.1) {
    lightness -= 0.02;
    primary = hsl(h, s, lightness);
  }
  const surfaceMuted = hsl(h, tint, 0.95);
  const tableRowHover = hsl(h, Math.min(tint * 1.3, 0.3), 0.91);
  return {
    ...base,
    primary,
    primaryForeground: '#FFFFFF',
    primaryHover: hsl(h, s, Math.min(lightness + 0.08, 0.55)),
    primarySoft: hsl(h, Math.min(s, 0.7), 0.91),
    secondary: hsl(h, 0.18, 0.36),
    secondaryForeground: '#FFFFFF',
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceMuted,
    text: hsl(h, 0.15, 0.1),
    textMuted: hsl(h, 0.1, 0.3),
    border: hsl(h, tint, 0.9),
    tableHeader: primary,
    tableHeaderText: '#FFFFFF',
    tableRowHover,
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
