import { isSystemFont } from './appearance-theme';
import { GOOGLE_FONTS_CATALOG, POPULAR_FEATURED_GOOGLE_FONTS } from './google-fonts-catalog';

export interface StandardFontItem {
  readonly name: string;
  readonly isDefault?: boolean;
  readonly isDownloaded?: boolean;
  readonly isSystem?: boolean;
  readonly category?: string;
}

export type FontOptionItem = StandardFontItem;

export const DOWNLOADED_FONTS_STORAGE_KEY = 'kstn_downloaded_google_fonts_v1';

/**
 * Danh sách 10 font chữ tiêu chuẩn chất lượng cao, tối ưu hiển thị tiếng Việt
 */
export const STANDARD_FONTS: readonly StandardFontItem[] = [
  { name: 'Be Vietnam Pro', isDefault: true, isDownloaded: true },
  { name: 'Roboto', isDownloaded: true },
  { name: 'Inter', isDownloaded: true },
  { name: 'Open Sans', isDownloaded: true },
  { name: 'Plus Jakarta Sans', isDownloaded: true },
  { name: 'Montserrat', isDownloaded: true },
  { name: 'Nunito', isDownloaded: true },
  { name: 'Merriweather', isDownloaded: true },
  { name: 'Arial', isSystem: true, isDownloaded: true },
  { name: 'Georgia', isSystem: true, isDownloaded: true },
] as const;

export function isStandardFont(fontName: string): boolean {
  return STANDARD_FONTS.some((item) => item.name.toLowerCase() === fontName.trim().toLowerCase());
}

export function getDownloadedGoogleFonts(): string[] {
  if (typeof window === 'undefined') {
    return [];
  }

  const seen = new Set<string>();
  const collected: string[] = [];

  const pushIfNew = (rawName: string) => {
    const trimmed = rawName.trim();
    const lower = trimmed.toLowerCase();
    if (!trimmed || isStandardFont(trimmed) || isSystemFont(trimmed) || seen.has(lower)) {
      return;
    }
    seen.add(lower);
    collected.push(trimmed);
  };

  try {
    const stored = window.localStorage.getItem(DOWNLOADED_FONTS_STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string') {
            pushIfNew(item);
          }
        }
      }
    }
  } catch {
    // Bỏ qua lỗi đọc cache font đã tải
  }

  for (const link of document.querySelectorAll<HTMLLinkElement>('link[data-google-font]')) {
    const fontAttr = link.dataset.googleFont;
    if (fontAttr) {
      pushIfNew(fontAttr);
    }
  }

  return collected;
}

export function saveDownloadedGoogleFont(fontName: string): string[] {
  const trimmed = fontName.trim();
  const current = getDownloadedGoogleFonts();
  if (!trimmed || isStandardFont(trimmed) || isSystemFont(trimmed)) {
    return current;
  }

  const exists = current.some((item) => item.toLowerCase() === trimmed.toLowerCase());
  const next = exists ? current : [trimmed, ...current];

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(DOWNLOADED_FONTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Bỏ qua lỗi ghi storage
    }
  }

  return next;
}

/**
 * Tìm kiếm và gợi ý font chữ từ danh mục hệ thống và Google Fonts.
 * Trả về danh sách gồm các font đã tải và các font Google chưa tải (có cờ isDownloaded).
 */
export function searchFontCatalog(
  searchQuery: string,
  downloadedFonts: readonly string[],
  currentFontFamily: string,
): FontOptionItem[] {
  const downloadedSet = new Set(downloadedFonts.map((f) => f.toLowerCase()));
  const seen = new Set<string>();
  const result: FontOptionItem[] = [];

  const addFont = (item: FontOptionItem) => {
    const lower = item.name.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(item);
    }
  };

  // 1. Font hiện tại của hệ thống (nếu có)
  const currentTrimmed = currentFontFamily.trim();
  if (currentTrimmed) {
    const isSys = isSystemFont(currentTrimmed);
    const isStd = isStandardFont(currentTrimmed);
    addFont({
      name: currentTrimmed,
      isDefault: currentTrimmed.toLowerCase() === 'be vietnam pro',
      isSystem: isSys,
      isDownloaded: isSys || isStd || downloadedSet.has(currentTrimmed.toLowerCase()),
    });
  }

  // 2. Font chuẩn tiêu chuẩn
  for (const std of STANDARD_FONTS) {
    addFont(std);
  }

  // 3. Font người dùng đã tải trước đó
  for (const downloaded of downloadedFonts) {
    addFont({
      name: downloaded,
      isDownloaded: true,
    });
  }

  // 4. Toàn bộ catalog Google Fonts & Font hệ thống
  for (const cat of GOOGLE_FONTS_CATALOG) {
    const isDownloaded = cat.isSystem ?? downloadedSet.has(cat.name.toLowerCase());
    addFont({
      name: cat.name,
      category: cat.category,
      isSystem: cat.isSystem,
      isDownloaded: Boolean(isDownloaded),
    });
  }

  const query = searchQuery.trim().toLowerCase();
  if (!query) {
    // Khi chưa tìm kiếm: hiển thị các font đã sẵn sàng + các font Google phổ biến gợi ý
    const readyFonts = result.filter((f) => f.isDownloaded ?? f.isSystem);
    const popularUnDownloaded = POPULAR_FEATURED_GOOGLE_FONTS.map((name) =>
      result.find((f) => f.name.toLowerCase() === name.toLowerCase()),
    )
      .filter((f): f is FontOptionItem => Boolean(f))
      .filter((f) => !f.isDownloaded && !f.isSystem)
      .slice(0, 8);

    return [...readyFonts, ...popularUnDownloaded];
  }

  // Khi có từ khoá: lọc và xếp hạng theo độ khớp (ưu tiên khớp đầu từ)
  const matched = result.filter((f) => f.name.toLowerCase().includes(query));

  matched.sort((a, b) => {
    const aLower = a.name.toLowerCase();
    const bLower = b.name.toLowerCase();
    const aStarts = aLower.startsWith(query);
    const bStarts = bLower.startsWith(query);

    if (aStarts && !bStarts) {
      return -1;
    }
    if (!aStarts && bStarts) {
      return 1;
    }

    // Ưu tiên font đã tải trước font chưa tải
    if (a.isDownloaded && !b.isDownloaded) {
      return -1;
    }
    if (!a.isDownloaded && b.isDownloaded) {
      return 1;
    }

    return a.name.localeCompare(b.name);
  });

  return matched.slice(0, 30);
}
