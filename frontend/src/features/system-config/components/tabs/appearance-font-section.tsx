'use client';

import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { loadGoogleFontFamily } from '../../lib/appearance-theme';
import type { AppearanceTheme } from '../../types/appearance-theme.types';
import { AppearanceFontDropdown } from './appearance-font-dropdown';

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
  fontStatus,
  isLoadingFont,
  onFontFamilyInputChange,
  onConfirmFontFamily,
  onResetStatus,
}: AppearanceFontSectionProps) {
  const [prevThemeFont, setPrevThemeFont] = useState(theme.fontFamily);
  const [previewFont, setPreviewFont] = useState(theme.fontFamily);

  if (theme.fontFamily !== prevThemeFont) {
    setPrevThemeFont(theme.fontFamily);
    setPreviewFont(theme.fontFamily);
  }

  // Preload preview font when selected so the preview card renders correctly
  useEffect(() => {
    void loadGoogleFontFamily(previewFont).catch(() => undefined);
  }, [previewFont]);

  const isApplied = previewFont.trim().toLowerCase() === theme.fontFamily.trim().toLowerCase();

  const handleSelectFont = (fontName: string) => {
    const trimmed = fontName.trim();
    if (!trimmed) {
      return;
    }
    setPreviewFont(trimmed);
    onFontFamilyInputChange(trimmed);
    onResetStatus?.();
  };

  const handleApply = async () => {
    await onConfirmFontFamily(previewFont);
  };

  return (
    <div className="space-y-4 p-5 sm:p-6">
      {/* Header: Title */}
      <div>
        <h2 className="text-fg text-base font-semibold">Font chữ hệ thống</h2>
      </div>

      {/* Form controls: Dropdown selector + Apply Button */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Custom Select / Combobox with Google Fonts suggestion & download */}
          <AppearanceFontDropdown
            currentThemeFont={theme.fontFamily}
            previewFont={previewFont}
            onSelectFont={handleSelectFont}
          />

          {/* Apply Button */}
          <Button
            type="button"
            shape="pill"
            onClick={() => void handleApply()}
            disabled={isLoadingFont}
            className={cn(
              'h-10 shrink-0 rounded-full px-5 text-xs font-semibold transition-all',
              !isApplied
                ? 'bg-accent hover:bg-accent-hover text-accent-on cursor-pointer shadow-xs'
                : 'border-line bg-surface-2 text-fg hover:bg-surface-2/80 cursor-pointer border',
            )}
          >
            {isLoadingFont ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" />
                Đang áp dụng…
              </span>
            ) : (
              'Áp dụng'
            )}
          </Button>
        </div>

        {/* Error message */}
        {fontStatus && !isApplied && (
          <p
            className={`mt-1 text-xs font-medium ${
              fontStatus.includes('Không thể') || fontStatus.includes('Không tìm thấy')
                ? 'text-danger'
                : 'text-fg-muted'
            }`}
          >
            {fontStatus}
          </p>
        )}
      </div>

      {/* Font Preview Card */}
      <div className="border-line/80 bg-surface-2/50 rounded-xl border p-4 sm:p-5 dark:bg-[#262626]">
        <p className="text-fg-muted mb-2 text-xs font-semibold tracking-wider uppercase dark:text-neutral-400">
          XEM TRƯỚC FONT CHỮ
        </p>
        <div
          style={{ fontFamily: `'${previewFont}', sans-serif` }}
          className="space-y-1.5 transition-all duration-200"
        >
          <p className="text-fg text-xl font-bold tracking-tight sm:text-2xl dark:text-white">
            Quản lý giáo dục
          </p>
          <p className="text-fg/80 text-sm sm:text-base dark:text-neutral-300">
            Tiếng Việt có dấu: Ă Â Ê Ô Ơ Ư Đ
          </p>
          <p className="text-fg-muted text-xs tracking-wide sm:text-sm dark:text-neutral-400">
            ABCDEFGHIJKLMNOPQRSTUVWXYZ · 0123456789
          </p>
        </div>
      </div>
    </div>
  );
}
