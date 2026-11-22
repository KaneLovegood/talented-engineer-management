'use client';

import { AlertCircle, Check, ChevronDown, LoaderCircle, RefreshCw, Search, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import type { CycleCreationProgramItem } from '@/features/admission-cycles/types/admission-cycle.types';
import { cn } from '@/lib/utils';

import type { CycleProgramPickerState } from '../hooks/use-cycle-program-picker';

export interface SelectedProgramSummary {
  entryCohortCode: string;
  id: string;
  name: string;
}

interface CycleProgramComboboxProps {
  onSelectProgram: (program: CycleCreationProgramItem) => void;
  picker: CycleProgramPickerState;
  programId: string;
  selectedSummary: SelectedProgramSummary | null;
}

function normalizeVi(value: string): string {
  return value
    .replace(/[Đđ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function highlightMatches(text: string, rawQuery: string): ReactNode {
  const tokens = rawQuery
    .trim()
    .split(/\s+/)
    .map(normalizeVi)
    .filter((token) => token.length >= 2);
  if (tokens.length === 0) {
    return text;
  }

  const normalizedChars = Array.from(text).map((ch) => normalizeVi(ch));
  const flatNormalized = normalizedChars.join('');
  const charToOrigIndex: number[] = [];
  normalizedChars.forEach((norm, origIdx) => {
    for (let i = 0; i < norm.length; i += 1) {
      charToOrigIndex.push(origIdx);
    }
  });

  const highlighted = new Array<boolean>(text.length).fill(false);
  for (const token of tokens) {
    let startAt = 0;
    while (startAt < flatNormalized.length) {
      const idx = flatNormalized.indexOf(token, startAt);
      if (idx === -1) {
        break;
      }
      for (let i = idx; i < idx + token.length; i += 1) {
        const origIdx = charToOrigIndex[i];
        if (origIdx !== undefined) {
          highlighted[origIdx] = true;
        }
      }
      startAt = idx + token.length;
    }
  }

  const segments: ReactNode[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const isHit = highlighted[cursor];
    let end = cursor + 1;
    while (end < text.length && highlighted[end] === isHit) {
      end += 1;
    }
    const chunk = text.slice(cursor, end);
    segments.push(
      isHit ? (
        <mark
          key={cursor}
          className="rounded-xs bg-amber-100/90 px-0.5 text-slate-900 dark:bg-amber-900/60 dark:text-amber-100"
        >
          {chunk}
        </mark>
      ) : (
        <span key={cursor}>{chunk}</span>
      ),
    );
    cursor = end;
  }
  return segments;
}

/** Searchable Vietnamese combobox with cohort filter chips and server-side pagination. */
export function CycleProgramCombobox({
  onSelectProgram,
  picker,
  programId,
  selectedSummary,
}: CycleProgramComboboxProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isDropdownOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  useEffect(() => {
    if (isDropdownOpen) {
      searchInputRef.current?.focus();
    }
  }, [isDropdownOpen]);

  const safeHighlightIndex = Math.min(highlightedIndex, Math.max(0, picker.items.length - 1));

  const handleChoose = (item: CycleCreationProgramItem) => {
    onSelectProgram(item);
    setIsDropdownOpen(false);
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, Math.max(0, picker.items.length - 1)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = picker.items[safeHighlightIndex];
      if (target) {
        handleChoose(target);
      }
    }
  };

  let listContent: ReactNode;
  if (picker.isError) {
    listContent = (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
      >
        <span className="flex items-center gap-1.5 font-medium">
          <AlertCircle className="size-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{picker.errorMessage ?? 'Không thể tải danh sách chương trình.'}</span>
        </span>
        <button
          type="button"
          onClick={picker.retry}
          className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-rose-700 shadow-2xs dark:bg-neutral-900 dark:text-rose-300"
        >
          <RefreshCw className="size-3" />
          <span>Thử lại</span>
        </button>
      </div>
    );
  } else if (picker.isLoading && picker.items.length === 0) {
    listContent = (
      <div className="flex items-center justify-center gap-2 py-5 text-xs text-slate-500 dark:text-neutral-400">
        <LoaderCircle className="text-drive-blue size-4 animate-spin" />
        <span>Đang tải danh sách chương trình...</span>
      </div>
    );
  } else if (picker.items.length === 0) {
    listContent = (
      <div className="py-5 text-center text-xs text-slate-500 dark:text-neutral-400">
        Không tìm thấy chương trình phù hợp.
        {(picker.searchInput || picker.selectedCohort) && (
          <button
            type="button"
            onClick={() => {
              picker.setSearchInput('');
              picker.setSelectedCohort('');
              setHighlightedIndex(0);
            }}
            className="text-drive-blue ml-1.5 cursor-pointer font-semibold hover:underline"
          >
            Xóa bộ lọc
          </button>
        )}
      </div>
    );
  } else {
    listContent = (
      <>
        {picker.items.map((item, idx) => {
          const isSelected = programId === item.id;
          const isFocused = safeHighlightIndex === idx;
          let rowBgClass = 'hover:bg-drive-card dark:hover:bg-neutral-800/60';
          if (isSelected) {
            rowBgClass = 'bg-drive-blue-container/50 dark:bg-blue-950/50';
          } else if (isFocused) {
            rowBgClass = 'bg-drive-card dark:bg-neutral-800/80';
          }

          return (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              onMouseEnter={() => setHighlightedIndex(idx)}
              onClick={() => handleChoose(item)}
              className={cn(
                'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                rowBgClass,
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {isSelected && (
                    <Check className="text-drive-blue size-3.5 stroke-[2.5] dark:text-blue-400" />
                  )}
                </span>
                <span className="truncate text-xs font-medium text-slate-900 sm:text-sm dark:text-neutral-100">
                  {highlightMatches(item.name, picker.debouncedSearch)}
                </span>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                  isSelected
                    ? 'text-drive-blue bg-white dark:bg-neutral-900 dark:text-blue-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300',
                )}
              >
                {item.entryCohortCode}
              </span>
            </button>
          );
        })}

        {picker.hasNextPage && (
          <div className="pt-1.5 text-center">
            <button
              type="button"
              disabled={picker.isFetching}
              onClick={picker.loadMore}
              className="text-drive-blue hover:bg-drive-blue-container/50 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-50 dark:text-blue-300"
            >
              {picker.isFetching && <LoaderCircle className="size-3 animate-spin" />}
              <span>
                Tải thêm ({picker.items.length} / {picker.total})
              </span>
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        id="cycle-program"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isDropdownOpen}
        onClick={() => setIsDropdownOpen((prev) => !prev)}
        className={cn(
          'flex h-10.5 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-sm transition-colors outline-none dark:bg-neutral-900',
          isDropdownOpen
            ? 'border-drive-blue ring-2 ring-blue-500/15 dark:border-blue-400'
            : 'border-slate-300 hover:border-slate-400 dark:border-neutral-700 dark:hover:border-neutral-500',
        )}
      >
        {selectedSummary ? (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate font-medium text-slate-900 dark:text-neutral-100">
              {selectedSummary.name}
            </span>
            <span className="bg-drive-blue-container/70 text-drive-blue-on-container shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums dark:bg-blue-950/70 dark:text-blue-200">
              {selectedSummary.entryCohortCode}
            </span>
          </span>
        ) : (
          <span className="truncate text-slate-400 dark:text-neutral-500">
            Chọn chương trình áp dụng...
          </span>
        )}
        <ChevronDown
          className={cn(
            'size-4 shrink-0 text-slate-500 transition-transform dark:text-neutral-400',
            isDropdownOpen && 'rotate-180',
          )}
        />
      </button>

      {isDropdownOpen && (
        <div className="animate-in fade-in-0 zoom-in-95 absolute right-0 left-0 z-30 mt-1.5 rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-[0_8px_28px_rgba(15,23,42,0.12)] duration-100 dark:border-neutral-700 dark:bg-neutral-900">
          <div className="focus-within:border-drive-blue bg-drive-card/80 flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 transition-colors focus-within:bg-white dark:border-neutral-700 dark:bg-neutral-800/70">
            {picker.isFetching ? (
              <LoaderCircle className="text-drive-blue size-3.5 shrink-0 animate-spin" />
            ) : (
              <Search className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            <input
              ref={searchInputRef}
              id="cycle-program-search"
              type="text"
              value={picker.searchInput}
              onKeyDown={handleSearchKeyDown}
              onChange={(event) => {
                picker.setSearchInput(event.target.value);
                setHighlightedIndex(0);
              }}
              placeholder="Tìm tên chương trình, ngành, khóa..."
              className="w-full bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400 sm:text-sm dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />
            {picker.searchInput && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => {
                  picker.setSearchInput('');
                  setHighlightedIndex(0);
                }}
                className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-neutral-700"
              >
                <X className="size-3" />
              </button>
            )}
            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500 tabular-nums dark:bg-neutral-900 dark:text-neutral-400">
              {picker.total} CT
            </span>
          </div>

          {picker.availableCohorts.length > 1 && (
            <div
              role="group"
              aria-label="Lọc theo khóa"
              className="mt-2 flex flex-wrap items-center gap-1"
            >
              <button
                type="button"
                aria-pressed={picker.selectedCohort === ''}
                onClick={() => {
                  picker.setSelectedCohort('');
                  setHighlightedIndex(0);
                }}
                className={cn(
                  'cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
                  picker.selectedCohort === ''
                    ? 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200'
                    : 'bg-drive-card text-slate-600 hover:bg-slate-200/70 dark:bg-neutral-800 dark:text-neutral-300',
                )}
              >
                Tất cả
              </button>
              {picker.availableCohorts.map((cohort) => {
                const active = picker.selectedCohort === cohort;
                return (
                  <button
                    key={cohort}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      picker.setSelectedCohort(active ? '' : cohort);
                      setHighlightedIndex(0);
                    }}
                    className={cn(
                      'cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums transition-colors',
                      active
                        ? 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200'
                        : 'bg-drive-card text-slate-600 hover:bg-slate-200/70 dark:bg-neutral-800 dark:text-neutral-300',
                    )}
                  >
                    {cohort}
                  </button>
                );
              })}
            </div>
          )}

          <div
            role="listbox"
            aria-label="Danh sách chương trình áp dụng"
            className="mt-2 max-h-56 space-y-0.5 overflow-y-auto pr-0.5"
          >
            {listContent}
          </div>
        </div>
      )}
    </div>
  );
}
