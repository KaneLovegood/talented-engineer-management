export interface StandardFontItem {
  readonly name: string;
  readonly isDefault?: boolean;
}

/**
 * Danh sách 10 font chữ tiêu chuẩn chất lượng cao, tối ưu hiển thị tiếng Việt
 */
export const STANDARD_FONTS: readonly StandardFontItem[] = [
  { name: 'Be Vietnam Pro', isDefault: true },
  { name: 'Roboto' },
  { name: 'Inter' },
  { name: 'Open Sans' },
  { name: 'Plus Jakarta Sans' },
  { name: 'Montserrat' },
  { name: 'Nunito' },
  { name: 'Merriweather' },
  { name: 'Arial' },
  { name: 'Georgia' },
] as const;

export function isStandardFont(fontName: string): boolean {
  return STANDARD_FONTS.some((item) => item.name.toLowerCase() === fontName.trim().toLowerCase());
}
