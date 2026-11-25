'use client';

import { Search, X } from 'lucide-react';
import type { KeyboardEvent, RefObject } from 'react';

import type { StartHubItem } from '../lib/start-hub-catalog';

interface StartHubCommandBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  isSearching: boolean;
  hasResults: boolean;
  activeOptionId?: string;
  quickActions: StartHubItem[];
  onQueryChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onSelectQuickAction: (action: StartHubItem, inNewTab: boolean) => void;
}

export function StartHubCommandBar({
  inputRef,
  query,
  isSearching,
  hasResults,
  activeOptionId,
  quickActions,
  onQueryChange,
  onKeyDown,
  onSelectQuickAction,
}: StartHubCommandBarProps) {
  const isListboxExpanded = isSearching && hasResults;

  return (
    <section aria-label="Tìm kiếm và tạo nhanh" className="w-full">
      <div className="border-line bg-surface focus-within:border-accent focus-within:ring-accent/15 flex h-[52px] w-full items-center gap-3 rounded-2xl border px-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] transition-[border-color,box-shadow] focus-within:ring-2 dark:shadow-none">
        <Search aria-hidden="true" className="text-fg-subtle size-4 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isListboxExpanded}
          aria-controls={isListboxExpanded ? 'start-hub-search-listbox' : undefined}
          aria-activedescendant={isListboxExpanded ? activeOptionId : undefined}
          aria-autocomplete="list"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Bạn muốn mở gì hôm nay?"
          aria-label="Tìm nhanh mục quản lý, việc cần làm hoặc trang đang mở"
          className="text-fg placeholder:text-fg-muted/75 min-w-0 flex-1 bg-transparent text-sm outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              onQueryChange('');
              inputRef.current?.focus();
            }}
            aria-label="Xóa từ khóa"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-colors focus-visible:outline-2"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="border-line bg-surface-2/65 text-fg-subtle hidden rounded-md border px-2 py-0.5 font-sans text-[11px] font-medium sm:inline-block"
          >
            /
          </kbd>
        )}
      </div>

      {quickActions.length > 0 ? (
        <div
          aria-label="Tạo nhanh"
          className="mt-3.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
        >
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              title={action.description}
              onClick={(event) => onSelectQuickAction(action, event.ctrlKey || event.metaKey)}
              className="text-fg-muted hover:bg-surface-2/80 hover:text-accent focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[12.5px] font-medium transition-colors focus-visible:outline-2"
            >
              <span aria-hidden="true" className="text-accent font-semibold">
                +
              </span>
              <span>{action.shortTitle ?? action.title}</span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
