'use client';

import { Check, ChevronDown, Download, Loader2, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import {
  type FontOptionItem,
  getDownloadedGoogleFonts,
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

  const resetSearchState = useCallback(() => {
    setSearchQuery('');
    setDebouncedQuery('');
    setDynamicSearchPhase('idle');
    setDynamicSearchResult(null);
    setDownloadError('');
  }, []);

  const handleCloseDropdown = useCallback(() => {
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

  // Click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        handleCloseDropdown();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [handleCloseDropdown]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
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

  const handleDownloadAndSelectFont = async (fontName: string) => {
    const trimmed = fontName.trim();
    if (!trimmed) {
      return;
    }
    setDownloadingFontName(trimmed);
    setDownloadError('');
    try {
      await loadGoogleFontFamily(trimmed);
      setDownloadedFonts(saveDownloadedGoogleFont(trimmed));
      onSelectFont(trimmed);
      handleCloseDropdown();
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : 'Không thể tải font này từ Google Fonts.',
      );
    } finally {
      setDownloadingFontName(null);
    }
  };

  const handleFontItemClick = (font: FontOptionItem) => {
    const isReady = Boolean(font.isDownloaded ?? font.isSystem);
    if (isReady) {
      onSelectFont(font.name);
      handleCloseDropdown();
    } else {
      void handleDownloadAndSelectFont(font.name);
    }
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
      <button
        type="button"
        title={`Tải font ${font.name} từ Google Fonts`}
        aria-label={`Tải font ${font.name} từ Google Fonts`}
        onClick={(e) => {
          e.stopPropagation();
          void handleDownloadAndSelectFont(font.name);
        }}
        className="border-line hover:border-accent hover:bg-surface-2 hover:text-accent text-fg-muted flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors"
      >
        <Download className="size-3" />
        <span>Tải về</span>
      </button>
    );
  };

  return (
    <div ref={containerRef} className="relative flex-1">
      <button
        type="button"
        id="appearance-font-select-trigger"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls="appearance-font-listbox"
        aria-label="Chọn font chữ hệ thống"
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
      {isOpen && (
        <div
          id="appearance-font-listbox"
          role="listbox"
          aria-label="Danh sách font chữ"
          className="border-line bg-surface absolute top-full left-0 z-50 mt-1.5 max-h-80 w-full overflow-hidden rounded-2xl border py-1 shadow-xl"
        >
          {/* Search / Custom Font Input */}
          <div className="border-line/60 border-b p-2">
            <div className="bg-surface-2/60 relative flex items-center rounded-full px-3">
              <Search className="text-fg-muted size-3.5 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder="Tìm kiếm hoặc gợi ý font từ Google..."
                className="text-fg placeholder:text-fg-muted h-8 w-full bg-transparent px-2 text-xs outline-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (catalogFonts.length > 0) {
                      handleFontItemClick(catalogFonts[0]);
                    } else if (dynamicSearchResult) {
                      void handleDownloadAndSelectFont(dynamicSearchResult.family);
                    }
                  } else if (e.key === 'Escape') {
                    handleCloseDropdown();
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
          <div className="max-h-60 space-y-0.5 overflow-y-auto p-1.5">
            {catalogFonts.map((font) => {
              const isSelected = previewFont.toLowerCase() === font.name.toLowerCase();
              const isReady = Boolean(font.isDownloaded ?? font.isSystem);

              return (
                <div
                  key={font.name}
                  onClick={() => handleFontItemClick(font)}
                  className={cn(
                    'hover:bg-surface-2/80 flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors',
                    isSelected && 'bg-accent-soft text-accent font-semibold',
                  )}
                >
                  {/* Font info */}
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className="truncate text-sm"
                      style={isReady ? { fontFamily: `'${font.name}', sans-serif` } : undefined}
                    >
                      {font.name}
                    </span>

                    {font.isDefault && (
                      <span className="border-line text-fg-muted py-0.2 shrink-0 rounded-full border px-1.5 text-[10px]">
                        Mặc định
                      </span>
                    )}
                    {font.isSystem && !font.isDefault && (
                      <span className="border-line text-fg-muted py-0.2 shrink-0 rounded-full border px-1.5 text-[10px]">
                        Hệ thống
                      </span>
                    )}
                    {font.isDownloaded && !font.isDefault && !font.isSystem && (
                      <span className="border-accent/30 bg-accent-soft/50 text-accent py-0.2 shrink-0 rounded-full border px-1.5 text-[10px]">
                        Đã tải
                      </span>
                    )}
                    {!isReady && (
                      <span className="text-fg-muted/70 shrink-0 text-[10px]">Google Font</span>
                    )}
                  </div>

                  {/* Actions / Status */}
                  <div className="ml-2 flex shrink-0 items-center">
                    {renderFontAction(font, isSelected)}
                  </div>
                </div>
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
                      disabled={downloadingFontName === dynamicSearchResult.family}
                      onClick={() => void handleDownloadAndSelectFont(dynamicSearchResult.family)}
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
                    Không tìm thấy font &ldquo;
                    <span className="text-fg font-medium">{debouncedQuery}</span>
                    &rdquo; trên Google Fonts.
                  </p>
                )}
              </>
            )}

            {downloadError && (
              <p className="text-danger px-3 py-1.5 text-xs font-medium">{downloadError}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
