'use client';

import { Check, ChevronDown, Download, Loader2, Search, X } from 'lucide-react';
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import {
  type FontOptionItem,
  getDownloadedGoogleFonts,
  isStandardFont,
  saveDownloadedGoogleFont,
  searchFontCatalog,
} from '../../lib/appearance-fonts';
import {
  type GoogleFontSearchResult,
  loadGoogleFontFamily,
  searchGoogleFontFamily,
} from '../../lib/appearance-theme';

type DynamicSearchPhase = 'idle' | 'searching' | 'found' | 'not-found';

interface AppearanceFontDropdownProps {
  readonly currentThemeFont: string;
  readonly previewFont: string;
  readonly onSelectFont: (fontName: string) => void;
}

export function AppearanceFontDropdown({
  currentThemeFont,
  previewFont,
  onSelectFont,
}: AppearanceFontDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [dynamicSearchPhase, setDynamicSearchPhase] = useState<DynamicSearchPhase>('idle');
  const [dynamicSearchResult, setDynamicSearchResult] = useState<GoogleFontSearchResult | null>(
    null,
  );
  const [downloadedFonts, setDownloadedFonts] = useState<string[]>(() =>
    getDownloadedGoogleFonts(),
  );
  const [downloadingFontName, setDownloadingFontName] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const selectionId = useRef(0);

  const resetSearchState = useCallback(() => {
    setSearchQuery('');
    setDebouncedQuery('');
    setDynamicSearchPhase('idle');
    setDynamicSearchResult(null);
    setDownloadError('');
  }, []);

  const handleCloseDropdown = useCallback(() => {
    if (document.activeElement?.closest('#appearance-font-dialog')) {
      triggerRef.current?.focus({ preventScroll: true });
    }
    selectionId.current += 1;
    setDownloadingFontName(null);
    setIsOpen(false);
    resetSearchState();
  }, [resetSearchState]);

  const handleToggleDropdown = () => {
    if (isOpen) {
      handleCloseDropdown();
    } else {
      setIsOpen(true);
      resetSearchState();
    }
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const frame = requestAnimationFrame(() => searchInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  // Tìm kiếm và gợi ý từ catalog hệ thống & Google Fonts
  const catalogFonts = useMemo(
    () => searchFontCatalog(searchQuery, downloadedFonts, currentThemeFont),
    [searchQuery, downloadedFonts, currentThemeFont],
  );

  // Nếu catalog không có kết quả phù hợp, tra cứu thêm từ Google Fonts API
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!isOpen || !trimmed || catalogFonts.length > 0) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        setDebouncedQuery(trimmed);
        setDynamicSearchPhase('searching');
        try {
          const result = await searchGoogleFontFamily(trimmed, controller.signal);
          if (controller.signal.aborted) {
            return;
          }
          if (result) {
            setDynamicSearchResult(result);
            setDynamicSearchPhase('found');
          } else {
            setDynamicSearchResult(null);
            setDynamicSearchPhase('not-found');
          }
        } catch (error) {
          if (
            controller.signal.aborted ||
            (error instanceof DOMException && error.name === 'AbortError')
          ) {
            return;
          }
          setDynamicSearchResult(null);
          setDynamicSearchPhase('not-found');
        }
      })();
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [catalogFonts.length, isOpen, searchQuery]);

  const handleSearchInputChange = (nextValue: string) => {
    setSearchQuery(nextValue);
    setDownloadError('');
    setDynamicSearchPhase('idle');
    setDynamicSearchResult(null);
    if (!nextValue.trim()) {
      setDebouncedQuery('');
    }
  };

  const selectFont = async (font: FontOptionItem) => {
    const name = font.name.trim();
    if (!name || downloadingFontName) {
      return;
    }
    const request = ++selectionId.current;
    setDownloadingFontName(name);
    setDownloadError('');
    try {
      // Downloaded fonts can still need their stylesheet after a reload.
      await loadGoogleFontFamily(name);
      if (selectionId.current !== request) {
        return;
      }
      if (!font.isDownloaded && !font.isSystem) {
        setDownloadedFonts(saveDownloadedGoogleFont(name));
      }
      onSelectFont(name);
      handleCloseDropdown();
      triggerRef.current?.focus({ preventScroll: true });
    } catch (error) {
      if (selectionId.current === request) {
        setDownloadingFontName(null);
        setDownloadError(
          error instanceof Error ? error.message : 'Không thể tải phông chữ này từ Google Fonts.',
        );
      }
    }
  };

  const moveFocus = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }
    event.preventDefault();
    const buttons = resultsRef.current?.querySelectorAll<HTMLButtonElement>('button:enabled');
    if (!buttons?.length) {
      return;
    }
    const index = Array.from(buttons).findIndex((item) => item === document.activeElement);
    const target =
      event.key === 'ArrowDown'
        ? buttons[index + 1]
        : buttons[index < 0 ? buttons.length - 1 : index - 1];
    (target ?? searchInputRef.current)?.focus();
  };

  const renderFontAction = (font: FontOptionItem, isSelected: boolean) => {
    if (downloadingFontName === font.name) {
      return (
        <span className="text-accent flex items-center gap-1 text-[11px] font-medium">
          <Loader2 className="size-3.5 animate-spin" />
          Đang tải…
        </span>
      );
    }
    const isReady = Boolean(font.isDownloaded ?? font.isSystem);
    if (isReady) {
      return isSelected ? <Check className="text-accent size-4" /> : null;
    }
    return (
      <span className="text-fg-muted flex items-center gap-1 text-xs font-medium">
        <Download className="size-3" />
        <span>Tải về</span>
      </span>
    );
  };

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1">
      <button
        ref={triggerRef}
        type="button"
        id="appearance-font-select-trigger"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'appearance-font-dialog' : undefined}
        aria-label={`Chọn phông chữ, ${previewFont}`}
        onClick={handleToggleDropdown}
        className="border-line bg-surface-2/40 hover:bg-surface-2/70 focus:border-accent flex h-10 w-full cursor-pointer items-center justify-between rounded-full border px-4 text-left text-sm font-medium transition-colors focus:ring-1 focus:outline-none"
      >
        <span className="text-fg truncate" style={{ fontFamily: `'${previewFont}', sans-serif` }}>
          {previewFont}
        </span>
        <ChevronDown
          className={cn(
            'text-fg-muted size-4 shrink-0 transition-transform duration-200',
            isOpen && 'rotate-180',
          )}
        />
      </button>

      {/* Dropdown Popover */}
      <AnchoredFloatingPortal
        open={isOpen}
        anchorRef={containerRef}
        onDismiss={handleCloseDropdown}
        matchAnchorWidth
        minWidth={320}
        maxHeight={320}
        sideOffset={6}
        id="appearance-font-dialog"
        role="dialog"
        aria-label="Chọn phông chữ"
        className="border-line bg-surface @container/fonts animate-in fade-in-0 zoom-in-95 flex flex-col overflow-hidden rounded-2xl border py-1 shadow-xl"
      >
        {/* Search / Custom Font Input */}
        <div className="border-line/60 shrink-0 border-b p-2">
          <div className="bg-surface-2/60 focus-within:ring-accent/50 relative flex items-center rounded-full px-3 focus-within:ring-2">
            <Search className="text-fg-muted size-3.5 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              aria-label="Tìm phông chữ"
              value={searchQuery}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              placeholder="Tìm phông chữ…"
              className="text-fg placeholder:text-fg-muted h-10 min-w-0 flex-1 bg-transparent px-2 text-sm outline-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (catalogFonts.length > 0) {
                    void selectFont(catalogFonts[0]);
                  } else if (dynamicSearchResult) {
                    void selectFont({ name: dynamicSearchResult.family });
                  }
                } else {
                  moveFocus(e);
                }
              }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => {
                  resetSearchState();
                  searchInputRef.current?.focus();
                }}
                className="text-fg-muted hover:text-fg cursor-pointer rounded-full p-0.5"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        </div>

        {/* Font list */}
        <div
          ref={resultsRef}
          className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain p-1.5"
        >
          {catalogFonts.map((font) => {
            const isSelected = previewFont.toLowerCase() === font.name.toLowerCase();
            const isReady = Boolean(font.isDownloaded ?? font.isSystem);

            return (
              <button
                type="button"
                key={font.name}
                aria-pressed={isSelected}
                disabled={downloadingFontName !== null}
                onKeyDown={moveFocus}
                onClick={() => void selectFont(font)}
                className={cn(
                  'hover:bg-surface-2/80 focus-visible:outline-accent flex min-h-10 w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2',
                  isSelected && 'bg-accent-soft text-accent font-semibold',
                )}
              >
                {/* Font info */}
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span
                    className="truncate text-sm"
                    style={isReady ? { fontFamily: `'${font.name}', sans-serif` } : undefined}
                  >
                    {font.name}
                  </span>

                  {font.isDefault && (
                    <span className="border-line text-fg-muted shrink-0 rounded-full border px-1.5 py-0.5 text-[11px]">
                      Mặc định
                    </span>
                  )}
                  {font.isSystem && !font.isDefault && (
                    <span className="border-line text-fg-muted shrink-0 rounded-full border px-1.5 py-0.5 text-[11px]">
                      Hệ thống
                    </span>
                  )}
                  {font.isDownloaded && !font.isSystem && !isStandardFont(font.name) && (
                    <span className="border-accent/30 bg-accent-soft/50 text-accent shrink-0 rounded-full border px-1.5 py-0.5 text-[11px]">
                      Đã tải
                    </span>
                  )}
                  {!isReady && (
                    <span className="text-fg-muted hidden shrink-0 text-[11px] @min-[24rem]/fonts:inline">
                      Google Fonts
                    </span>
                  )}
                </span>

                {/* Actions / Status */}
                <span className="ml-2 flex shrink-0 items-center">
                  {renderFontAction(font, isSelected)}
                </span>
              </button>
            );
          })}

          {/* Fallback động khi không có trong catalog nhưng tìm thấy trên Google Fonts */}
          {catalogFonts.length === 0 && (
            <>
              {dynamicSearchPhase === 'searching' && (
                <div className="text-fg-muted flex items-center gap-2 px-3 py-3 text-xs">
                  <Loader2 className="text-accent size-3.5 shrink-0 animate-spin" />
                  <span>
                    Đang tìm &ldquo;
                    <span className="text-fg font-medium">{debouncedQuery}</span>
                    &rdquo; trên Google Fonts…
                  </span>
                </div>
              )}

              {dynamicSearchPhase === 'found' && dynamicSearchResult && (
                <div className="border-line/70 bg-surface-2/40 my-1 flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-fg truncate text-xs font-semibold">
                      {dynamicSearchResult.family}
                    </p>
                    <p className="text-fg-muted text-[11px]">Tìm thấy trên Google Fonts</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    shape="pill"
                    variant="drive-primary"
                    disabled={downloadingFontName !== null}
                    onKeyDown={moveFocus}
                    onClick={() => void selectFont({ name: dynamicSearchResult.family })}
                    className="shrink-0 gap-1.5 rounded-full px-3.5 text-xs"
                  >
                    {downloadingFontName === dynamicSearchResult.family ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" />
                        Đang tải…
                      </>
                    ) : (
                      <>
                        <Download className="size-3.5" />
                        Tải về
                      </>
                    )}
                  </Button>
                </div>
              )}

              {dynamicSearchPhase === 'not-found' && (
                <p className="text-fg-muted px-3 py-3 text-xs">
                  Không tìm thấy phông chữ &ldquo;
                  <span className="text-fg font-medium">{debouncedQuery}</span>
                  &rdquo; trên Google Fonts.
                </p>
              )}
            </>
          )}
        </div>
        {downloadError && (
          <p role="alert" className="text-danger shrink-0 px-3 py-1.5 text-xs font-medium">
            {downloadError}
          </p>
        )}
      </AnchoredFloatingPortal>
    </div>
  );
}
