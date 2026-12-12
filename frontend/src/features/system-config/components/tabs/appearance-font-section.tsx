'use client';

import { RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

import { DEFAULT_APPEARANCE_THEME } from '../../lib/appearance-theme';
import type { AppearanceTheme } from '../../types/appearance-theme.types';
import { AppearanceFontDropdown } from './appearance-font-dropdown';

const FONT_SIZES = [12, 14, 16, 18, 20] as const;
const SIZE_LABELS = ['Nhỏ', 'Vừa', 'Chuẩn', 'Lớn', 'Cực lớn'];

export function AppearanceFontSection({
  theme,
  previewFont,
  onPreviewFontChange,
  onChange,
}: {
  theme: AppearanceTheme;
  previewFont: string;
  onPreviewFontChange: (font: string) => void;
  onChange: (patch: Partial<Pick<AppearanceTheme, 'fontFamily' | 'baseFontSize'>>) => void;
}) {
  const applied = previewFont.toLowerCase() === theme.fontFamily.toLowerCase();

  const resetTypography = () => {
    const { fontFamily, baseFontSize } = DEFAULT_APPEARANCE_THEME;
    onPreviewFontChange(fontFamily);
    onChange({ fontFamily, baseFontSize });
  };

  return (
    <section className="space-y-4" aria-labelledby="appearance-font-title">
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          <h2 id="appearance-font-title" className="text-fg text-base font-semibold">
            Phông chữ
          </h2>
          <Button
            type="button"
            shape="pill"
            variant="drive-ghost"
            size="sm"
            className="text-fg-muted h-9 text-xs"
            title="Đặt lại phông chữ và cỡ chữ"
            aria-label="Đặt lại phông chữ và cỡ chữ"
            onClick={resetTypography}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Đặt lại
          </Button>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <AppearanceFontDropdown
            currentThemeFont={theme.fontFamily}
            previewFont={previewFont}
            onSelectFont={onPreviewFontChange}
          />
          <Button
            type="button"
            shape="pill"
            variant="drive-primary"
            size="pill-sm"
            className="h-10"
            onClick={() => onChange({ fontFamily: previewFont })}
            disabled={applied}
          >
            Áp dụng
          </Button>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-fg text-sm font-medium">Cỡ chữ</h3>
          <span className="text-fg-muted text-xs tabular-nums">{theme.baseFontSize} px</span>
        </div>
        <div className="mx-[10%]">
          <Slider
            aria-label="Cỡ chữ cơ bản"
            thumbAriaLabel="Cỡ chữ cơ bản"
            min={12}
            max={20}
            step={2}
            marks={FONT_SIZES}
            value={theme.baseFontSize}
            onValueChange={(value) => {
              if (typeof value === 'number') {
                onChange({ baseFontSize: value });
              }
            }}
          />
        </div>
        <div className="grid grid-cols-5">
          {FONT_SIZES.map((size, index) => (
            <button
              key={size}
              type="button"
              aria-label={`${SIZE_LABELS[index]}, ${size} px`}
              aria-pressed={theme.baseFontSize === size}
              className={cn(
                'focus-visible:outline-accent hover:bg-surface-2 flex min-h-10 cursor-pointer flex-col items-center justify-center rounded-xl text-xs tabular-nums transition-colors focus-visible:outline-2',
                theme.baseFontSize === size
                  ? 'text-accent bg-accent-soft/60 font-semibold'
                  : 'text-fg-muted',
              )}
              onClick={() => onChange({ baseFontSize: size })}
            >
              {size}
              <span className="hidden @min-[24rem]/controls:block">{SIZE_LABELS[index]}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
