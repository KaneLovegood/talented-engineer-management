'use client';

import { AlertCircle, LoaderCircle, RefreshCw, Search, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import type { CycleCreationProgramItem } from '@/features/admission-cycles/types/admission-cycle.types';
import { cn } from '@/lib/utils';

import type { CycleProgramPickerState } from '../hooks/use-cycle-program-picker';
import { CycleQuestionCard } from './cycle-question-card';

interface SelectedProgramSummary {
  entryCohortCode: string;
  id: string;
  name: string;
}

interface CycleCreateStepProgramProps {
  isActive: boolean;
  isCompleted: boolean;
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

/** Highlights accent-insensitive token matches inside a program name. */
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

/**
 * Câu 1 (Phương án A): Server-side Vietnamese search + Cohort filter chips + paginated list.
 * Automatically collapses into a clean 1-line summary with a `Đổi` button once chosen.
 */
export function CycleCreateStepProgram({
  isActive,
  isCompleted,
  onSelectProgram,
  picker,
  programId,
  selectedSummary,
}: CycleCreateStepProgramProps) {
  const [isChanging, setIsChanging] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isCollapsed = Boolean(programId && selectedSummary && !isChanging);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [picker.items]);

  useEffect(() => {
    if (isChanging) {
      searchInputRef.current?.focus();
    }
  }, [isChanging]);

  const handleChoose = (item: CycleCreationProgramItem) => {
    onSelectProgram(item);
    setIsChanging(false);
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
      const target = picker.items[highlightedIndex];
      if (target) {
        handleChoose(target);
      }
    } else if (event.key === 'Escape' && isChanging && programId) {
      event.stopPropagation();
      setIsChanging(false);
    }
  };

  return (
    <CycleQuestionCard
      id="create-step-1"
      isActive={isActive || isChanging}
      isCompleted={isCompleted && !isChanging}
      question="Đợt xét duyệt này áp dụng cho chương trình nào?"
      required
      headerActionSlot={
        isChanging && programId ? (
          <button
            type="button"
            onClick={() => setIsChanging(false)}
            className="text-xs font-semibold text-slate-500 transition-colors hover:text-slate-800 dark:text-neutral-400 dark:hover:text-neutral-200"
          >
            Hủy đổi
          </button>
        ) : undefined
      }
    >
      {isCollapsed && selectedSummary ? (
        <div
          id="cycle-program"
          className="bg-drive-bg flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 dark:bg-neutral-800/70"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-semibold text-slate-900 dark:text-neutral-100">
              {selectedSummary.name}
            </span>
            <span className="text-drive-blue shrink-0 rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold shadow-2xs dark:bg-neutral-900 dark:text-blue-300">
              {selectedSummary.entryCohortCode}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsChanging(true)}
            className="text-drive-blue hover:bg-drive-blue-container/60 shrink-0 cursor-pointer rounded-full border border-slate-200/90 bg-white px-3 py-1 text-xs font-semibold transition-colors dark:border-neutral-700 dark:bg-neutral-900 dark:text-blue-300"
          >
            Đổi
          </button>
        </div>
      ) : (
        <div id="cycle-program" className="space-y-3">
          {/* Underline Search Input */}
          <div className="focus-within:border-drive-blue flex items-center gap-2 border-b border-slate-300 pb-2 transition-colors focus-within:border-b-2 dark:border-neutral-700">
            {picker.isFetching ? (
              <LoaderCircle className="text-drive-blue size-4 shrink-0 animate-spin" />
            ) : (
              <Search className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            <label htmlFor="cycle-program-search" className="sr-only">
              Tìm chương trình áp dụng
            </label>
            <input
              ref={searchInputRef}
              id="cycle-program-search"
              type="text"
              value={picker.searchInput}
              onKeyDown={handleSearchKeyDown}
              onChange={(e) => picker.setSearchInput(e.target.value)}
              placeholder="Tìm tên chương trình, ngành hoặc khóa (VD: ktpm 21)..."
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />
            {picker.searchInput && (
              <button
                type="button"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => picker.setSearchInput('')}
                className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800"
              >
                <X className="size-3.5" />
              </button>
            )}
            <span className="bg-drive-bg shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-slate-500 tabular-nums dark:bg-neutral-800 dark:text-neutral-400">
              {picker.total} CT
            </span>
          </div>

          {/* Cohort Filter Chips */}
          {picker.availableCohorts.length > 1 && (
            <div
              role="group"
              aria-label="Lọc theo khóa"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-pressed={picker.selectedCohort === ''}
                onClick={() => picker.setSelectedCohort('')}
                className={cn(
                  'cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                  picker.selectedCohort === ''
                    ? 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200'
                    : 'bg-drive-bg text-slate-600 hover:bg-slate-200/70 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700',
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
                    onClick={() => picker.setSelectedCohort(active ? '' : cohort)}
                    className={cn(
                      'cursor-pointer rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors',
                      active
                        ? 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200'
                        : 'bg-drive-bg text-slate-600 hover:bg-slate-200/70 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700',
                    )}
                  >
                    {cohort}
                  </button>
                );
              })}
            </div>
          )}

          {/* Paginated Scrollable Program Radio List */}
          <div
            role="radiogroup"
            aria-label="Danh sách chương trình áp dụng"
            className="max-h-60 space-y-1 overflow-y-auto pr-0.5"
          >
            {picker.isError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <span className="flex items-center gap-2 font-medium">
                  <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{picker.errorMessage || 'Không thể tải danh sách chương trình.'}</span>
                </span>
                <button
                  type="button"
                  onClick={picker.retry}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 shadow-2xs transition-colors hover:bg-rose-100/70 dark:bg-neutral-900 dark:text-rose-300"
                >
                  <RefreshCw className="size-3" />
                  <span>Thử lại</span>
                </button>
              </div>
            ) : picker.isLoading && picker.items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500 dark:text-neutral-400">
                <LoaderCircle className="text-drive-blue size-4 animate-spin" />
                <span>Đang tải danh sách chương trình...</span>
              </div>
            ) : picker.items.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-500 dark:text-neutral-400">
                Không tìm thấy chương trình nào phù hợp.
                {(picker.searchInput || picker.selectedCohort) && (
                  <button
                    type="button"
                    onClick={() => {
                      picker.setSearchInput('');
                      picker.setSelectedCohort('');
                    }}
                    className="text-drive-blue ml-1.5 cursor-pointer font-semibold hover:underline"
                  >
                    Xóa bộ lọc
                  </button>
                )}
              </div>
            ) : (
              <>
                {picker.items.map((item, idx) => {
                  const isSelected = programId === item.id;
                  const isFocused = highlightedIndex === idx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleChoose(item)}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors',
                        isSelected
                          ? 'bg-drive-blue-container/45 dark:bg-blue-950/45'
                          : isFocused
                            ? 'bg-drive-bg dark:bg-neutral-800/80'
                            : 'hover:bg-drive-bg dark:hover:bg-neutral-800/60',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'grid size-4 shrink-0 place-items-center rounded-full border-2 transition-colors',
                            isSelected
                              ? 'border-drive-blue dark:border-blue-400'
                              : 'border-slate-400/80 dark:border-neutral-600',
                          )}
                        >
                          {isSelected && (
                            <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" />
                          )}
                        </span>
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-neutral-100">
                          {highlightMatches(item.name, picker.debouncedSearch)}
                        </span>
                      </div>

                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 font-mono text-[10.5px] font-bold',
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
                      className="text-drive-blue hover:bg-drive-blue-container/50 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 dark:text-blue-300"
                    >
                      {picker.isFetching && <LoaderCircle className="size-3 animate-spin" />}
                      <span>
                        Tải thêm ({picker.items.length} / {picker.total})
                      </span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </CycleQuestionCard>
  );
}
