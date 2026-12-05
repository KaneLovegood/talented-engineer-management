'use client';

import Link from 'next/link';

import { AssistantRobotIcon } from '@/features/ai-assistant/components/assistant-robot-icon';
import { cn } from '@/lib/utils';

import type { StartHubItem } from '../lib/start-hub-catalog';
import type { SearchCandidate, SearchTagTone } from '../lib/start-hub-search';

interface StartHubSearchResultsProps {
  query: string;
  isSearchingRemote: boolean;
  searchEntries: SearchCandidate[];
  selectedIndex: number;
  fallbackModules: StartHubItem[];
  canUseAi: boolean;
  assistantName: string;
  onSelectedIndexChange: (index: number) => void;
  onSelectSearchEntry: (entry: SearchCandidate, inNewTab: boolean) => void;
  onClearSearch: () => void;
  onAskAi: () => void;
}

function getToneClassName(tone: SearchTagTone): string {
  if (tone === 'warn') {
    return 'text-warn font-medium';
  }
  if (tone === 'accent') {
    return 'text-accent font-medium';
  }
  if (tone === 'ok') {
    return 'text-ok font-medium';
  }
  return 'text-fg-subtle';
}

export function StartHubSearchResults({
  query,
  isSearchingRemote,
  searchEntries,
  selectedIndex,
  fallbackModules,
  canUseAi,
  assistantName,
  onSelectedIndexChange,
  onSelectSearchEntry,
  onClearSearch,
  onAskAi,
}: StartHubSearchResultsProps) {
  const trimmedQuery = query.trim();
  const statusText = isSearchingRemote
    ? 'Đang tìm thêm trong dữ liệu...'
    : searchEntries.length > 0
      ? `Tìm thấy ${searchEntries.length} kết quả`
      : 'Không có kết quả';

  return (
    <section
      aria-label="Kết quả tìm kiếm"
      className="border-line bg-surface mx-auto mt-4 w-full max-w-[600px] rounded-2xl border p-2.5 shadow-sm sm:p-3"
    >
      <div className="border-line text-fg-subtle mb-1.5 flex flex-wrap items-center justify-between gap-2 border-b px-2 pb-2 text-xs">
        <span aria-live="polite">{statusText}</span>
        <span className="hidden sm:inline">↑↓ chọn · Enter mở · Ctrl+Enter mở tab mới</span>
      </div>

      {searchEntries.length > 0 ? (
        <div
          id="start-hub-search-listbox"
          role="listbox"
          aria-label="Kết quả tìm kiếm"
          className="flex flex-col gap-0.5"
        >
          {searchEntries.map((entry, index) => {
            const isActive = index === selectedIndex;
            return (
              <button
                key={entry.id}
                id={`start-hub-opt-${index}`}
                type="button"
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => onSelectedIndexChange(index)}
                onClick={(event) => onSelectSearchEntry(entry, event.ctrlKey || event.metaKey)}
                className={cn(
                  'focus-visible:outline-accent flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2',
                  isActive ? 'bg-accent-soft/50' : 'hover:bg-surface-2/80',
                )}
              >
                <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-2.5">
                  <span className="text-fg shrink-0 truncate text-[13.5px] font-medium sm:max-w-[58%]">
                    {entry.title}
                  </span>
                  <span className="text-fg-subtle min-w-0 truncate text-xs">{entry.subtitle}</span>
                </span>
                <span
                  className={cn(
                    'shrink-0 text-xs whitespace-nowrap tabular-nums',
                    getToneClassName(entry.tagTone),
                  )}
                >
                  {entry.tag}
                </span>
              </button>
            );
          })}
        </div>
      ) : !isSearchingRemote ? (
        <div className="py-6 text-center">
          <p className="text-fg-muted text-[13px]">
            Không tìm thấy mục nào khớp với &ldquo;{trimmedQuery}&rdquo;.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onClearSearch}
              className="bg-accent-soft/75 text-accent hover:bg-accent-soft focus-visible:outline-accent cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2"
            >
              Xóa từ khóa
            </button>
            {fallbackModules.slice(0, 3).map((mod) => (
              <Link
                key={mod.id}
                href={mod.href}
                className="bg-surface-2 text-fg-muted hover:text-accent focus-visible:outline-accent rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2"
              >
                {mod.shortTitle ?? mod.title}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {canUseAi ? (
        <div className="border-line mt-2 border-t pt-2">
          <button
            type="button"
            onClick={onAskAi}
            className="hover:bg-accent-soft/50 focus-visible:outline-accent flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-2"
          >
            <span className="flex min-w-0 items-center gap-2 text-[13px]">
              <AssistantRobotIcon className="size-4.5 shrink-0" />
              <span className="text-fg truncate">
                Hỏi {assistantName} về{' '}
                <strong className="font-semibold">&ldquo;{trimmedQuery}&rdquo;</strong>
              </span>
            </span>
            <span className="text-accent shrink-0 text-xs font-semibold">Mở AI →</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
