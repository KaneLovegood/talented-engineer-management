'use client';

import { type LucideIcon, Search, X } from 'lucide-react';
import type { KeyboardEvent, RefObject } from 'react';

import { cn } from '@/lib/utils';

export type SpotlightScope = 'all' | 'create' | 'tabs';

export interface SpotlightEntry {
  id: string;
  kind: 'tab' | 'create' | 'module';
  title: string;
  subtitle: string;
  tag: string;
  isDraft?: boolean;
  href: string;
  tabId?: string;
  actionId?: string;
  icon: LucideIcon;
  keywords: string;
}

interface StartHubSpotlightProps {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  scope: SpotlightScope;
  openTabCount: number;
  createActionCount: number;
  entries: SpotlightEntry[];
  selectedIndex: number;
  onQueryChange: (value: string) => void;
  onScopeChange: (scope: SpotlightScope) => void;
  onSelectedIndexChange: (index: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onSelectEntry: (entry: SpotlightEntry, inNewTab: boolean) => void;
}

function getEntryTagClassName(isDraft: boolean | undefined, isActive: boolean): string {
  if (isDraft) {
    return 'bg-warn-soft text-warn';
  }
  if (isActive) {
    return 'bg-accent-soft text-accent';
  }
  return 'bg-surface-2 text-fg-muted';
}

export function StartHubSpotlight({
  inputRef,
  query,
  scope,
  openTabCount,
  createActionCount,
  entries,
  selectedIndex,
  onQueryChange,
  onScopeChange,
  onSelectedIndexChange,
  onKeyDown,
  onSelectEntry,
}: StartHubSpotlightProps) {
  const scopeOptions: Array<{ id: SpotlightScope; label: string }> = [
    { id: 'all', label: 'Gợi ý nhanh' },
    ...(createActionCount > 0
      ? [{ id: 'create' as const, label: `Khởi tạo (${createActionCount})` }]
      : []),
    { id: 'tabs', label: `Tab đang mở (${openTabCount})` },
  ];

  const emptyMessage =
    scope === 'tabs' && !query.trim()
      ? 'Chưa có tab tác vụ nào khác đang mở trong phiên này.'
      : `Không tìm thấy chức năng phù hợp với "${query.trim()}".`;

  return (
    <section
      aria-label="Tìm kiếm và lệnh nhanh"
      className="bg-surface border-line/75 w-full overflow-hidden rounded-2xl border shadow-[0_10px_30px_rgba(11,87,208,0.07),0_1px_3px_rgba(15,23,42,0.05)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.42)]"
    >
      <div className="border-line/55 flex items-center gap-2.5 border-b px-4 py-3">
        <Search aria-hidden="true" className="text-accent size-4.5 shrink-0" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Tìm phân hệ, tác vụ tạo mới hoặc chuyển nhanh tab đang mở..."
          aria-label="Tìm nhanh chức năng, tác vụ hoặc tab đang mở"
          className="text-fg placeholder:text-fg-subtle min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            aria-label="Xóa từ khóa tìm kiếm"
            className="text-fg-muted hover:text-fg hover:bg-surface-2 focus-visible:outline-accent grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-colors focus-visible:outline-2"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="border-line/70 bg-surface-2 text-fg-subtle hidden rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold sm:inline-block"
          >
            /
          </kbd>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Phạm vi tìm nhanh"
        className="border-line/55 bg-surface-2/70 flex flex-wrap items-center justify-center gap-1.5 border-b px-3 py-2"
      >
        {scopeOptions.map((option) => {
          const isSelected = scope === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onScopeChange(option.id)}
              className={cn(
                'focus-visible:outline-accent cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2',
                isSelected
                  ? 'bg-accent-soft text-accent'
                  : 'text-fg-muted hover:bg-surface hover:text-fg',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div role="listbox" aria-label="Kết quả gợi ý" className="flex flex-col gap-0.5 p-1.5">
        {entries.length > 0 ? (
          entries.map((entry, index) => {
            const Icon = entry.icon;
            const isActive = index === selectedIndex;
            return (
              <button
                key={entry.id}
                type="button"
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => onSelectedIndexChange(index)}
                onClick={(event) => onSelectEntry(entry, event.ctrlKey || event.metaKey)}
                className={cn(
                  'focus-visible:outline-accent flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-2',
                  isActive ? 'bg-accent-soft/55' : 'hover:bg-accent-soft/35',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-lg transition-colors',
                    isActive
                      ? 'bg-accent-soft text-accent'
                      : 'bg-surface-2 text-accent dark:bg-surface-2',
                  )}
                >
                  <Icon className="size-4" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="text-fg block truncate text-[13px] font-semibold">
                    {entry.title}
                  </span>
                  <span className="text-fg-muted block truncate text-xs">{entry.subtitle}</span>
                </span>

                <span
                  className={cn(
                    'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap',
                    getEntryTagClassName(entry.isDraft, isActive),
                  )}
                >
                  {entry.tag}
                </span>
              </button>
            );
          })
        ) : (
          <div className="px-4 py-6 text-center">
            <p className="text-fg-muted text-xs font-medium">{emptyMessage}</p>
            {query.trim() ? (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className="text-accent hover:bg-accent-soft/50 mt-2.5 inline-flex h-7 cursor-pointer items-center rounded-full px-3 text-xs font-semibold transition-colors"
              >
                Xóa tìm kiếm
              </button>
            ) : null}
          </div>
        )}
      </div>

      <div className="border-line/55 bg-surface-2/70 text-fg-subtle hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t px-4 py-2 text-[11px] sm:flex">
        <span className="inline-flex items-center gap-1">
          <kbd className="border-line/70 bg-surface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            ↑
          </kbd>
          <kbd className="border-line/70 bg-surface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            ↓
          </kbd>
          <span>chọn</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="border-line/70 bg-surface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            Enter
          </kbd>
          <span>mở ở tab này</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="border-line/70 bg-surface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            Ctrl
          </kbd>
          <span>+</span>
          <kbd className="border-line/70 bg-surface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            Enter
          </kbd>
          <span>mở tab mới</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <kbd className="border-line/70 bg-surface rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            Esc
          </kbd>
          <span>xóa</span>
        </span>
      </div>
    </section>
  );
}
