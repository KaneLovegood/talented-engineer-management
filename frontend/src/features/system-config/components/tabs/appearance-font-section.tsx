'use client';

import { Check, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { STANDARD_FONTS } from '../../lib/appearance-fonts';
import type { AppearanceTheme } from '../../types/appearance-theme.types';

interface AppearanceFontSectionProps {
  readonly theme: AppearanceTheme;
  readonly fontFamilyInput: string;
  readonly fontStatus: string;
  readonly isLoadingFont: boolean;
  readonly onFontFamilyInputChange: (val: string) => void;
  readonly onConfirmFontFamily: (fontName?: string) => Promise<void>;
  readonly onResetStatus?: () => void;
}

export function AppearanceFontSection({
  theme,
  fontFamilyInput,
  fontStatus,
  isLoadingFont,
  onFontFamilyInputChange,
  onConfirmFontFamily,
  onResetStatus,
}: AppearanceFontSectionProps) {
  const isCustomFont = !STANDARD_FONTS.some(
    (f) => f.name.toLowerCase() === theme.fontFamily.toLowerCase(),
  );

  return (
    <div className="space-y-4 p-5 sm:p-6">
      {/* Google Settings Row: Title + Custom Font Input */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-fg text-base font-semibold">Font chữ hệ thống</h2>
          <p className="text-fg-muted text-sm">
            Đang dùng:{' '}
            <span
              className="text-fg font-semibold"
              style={{ fontFamily: `'${theme.fontFamily}', sans-serif` }}
            >
              {theme.fontFamily}
            </span>
          </p>
          {fontStatus && (
            <span
              className={`block text-xs font-medium ${
                fontStatus.includes('Không thể') || fontStatus.includes('Không tìm thấy')
                  ? 'text-danger'
                  : 'text-accent'
              }`}
            >
              {fontStatus}
            </span>
          )}
        </div>

        {/* Right: Custom Font Input Field & Button */}
        <div className="w-full sm:w-auto">
          <div className="flex max-w-sm gap-2">
            <input
              aria-label="Tên font chữ Google"
              value={fontFamilyInput}
              onChange={(e) => {
                onFontFamilyInputChange(e.target.value);
                onResetStatus?.();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void onConfirmFontFamily();
                }
              }}
              placeholder="Nhập tên font (ví dụ Roboto)"
              className="border-line bg-surface focus:border-accent text-fg placeholder:text-fg-muted h-9 min-w-0 flex-1 rounded-lg border px-3 text-xs outline-none focus:ring-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoadingFont}
              onClick={() => void onConfirmFontFamily()}
              className="rounded-lg text-xs"
            >
              {isLoadingFont ? (
                <span className="flex items-center gap-1.5">
                  <Loader2 className="size-3 animate-spin" />
                  Đang tải…
                </span>
              ) : (
                'Dùng font'
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Clean Material 3 Suggestion Chips Row */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-fg-muted text-xs">Gợi ý font chuẩn:</span>
        {STANDARD_FONTS.map(({ name }) => {
          const isActive = theme.fontFamily.toLowerCase() === name.toLowerCase();
          return (
            <button
              key={name}
              type="button"
              disabled={isLoadingFont}
              aria-pressed={isActive}
              onClick={() => void onConfirmFontFamily(name)}
              style={{ fontFamily: `'${name}', sans-serif` }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-xs transition-all ${
                isActive
                  ? 'border-accent bg-accent-soft text-accent ring-accent/30 font-semibold shadow-2xs ring-1'
                  : 'border-line text-fg-muted hover:border-line-strong hover:bg-surface-2/60 hover:text-fg'
              }`}
            >
              {isActive && <Check className="size-3" />}
              {name}
            </button>
          );
        })}

        {/* Dynamic chip if user entered an external Google Font */}
        {isCustomFont && (
          <button
            type="button"
            disabled
            aria-pressed="true"
            style={{ fontFamily: `'${theme.fontFamily}', sans-serif` }}
            className="border-accent bg-accent-soft text-accent ring-accent/30 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold shadow-2xs ring-1"
          >
            <Check className="size-3" />
            {theme.fontFamily}
          </button>
        )}
      </div>
    </div>
  );
}
