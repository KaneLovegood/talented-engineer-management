'use client';

import { Plus, Search, X } from 'lucide-react';
import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from 'react';

import { AssistantRobotIcon } from '@/features/ai-assistant/components/assistant-robot-icon';

import type { StartHubItem } from '../lib/start-hub-catalog';

interface StartHubCommandBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  isSearching: boolean;
  hasResults: boolean;
  activeOptionId?: string;
  quickActions: StartHubItem[];
  canUseAi: boolean;
  assistantName: string;
  onQueryChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onSelectQuickAction: (action: StartHubItem, inNewTab: boolean) => void;
  onAskAi: () => void;
}

export function StartHubCommandBar({
  inputRef,
  query,
  isSearching,
  hasResults,
  activeOptionId,
  quickActions,
  canUseAi,
  assistantName,
  onQueryChange,
  onKeyDown,
  onSelectQuickAction,
  onAskAi,
}: StartHubCommandBarProps) {
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useRef<HTMLDivElement>(null);
  const isListboxExpanded = isSearching && hasResults;
  const hasQuickActions = quickActions.length > 0;

  useEffect(() => {
    if (!createMenuOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (createMenuRef.current && !createMenuRef.current.contains(event.target as Node)) {
        setCreateMenuOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCreateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [createMenuOpen]);

  return (
    <section aria-label="Tìm kiếm và tạo nhanh" className="mx-auto w-full max-w-[600px]">
      <div className="border-line bg-surface focus-within:border-accent focus-within:ring-accent/15 relative flex h-12 w-full items-center gap-1.5 rounded-full border px-2 shadow-[0_2px_12px_rgba(15,23,42,0.06)] transition-[border-color,box-shadow] focus-within:ring-2 sm:h-[52px] sm:gap-2 sm:px-2.5 dark:shadow-[0_2px_14px_rgba(0,0,0,0.3)]">
        {hasQuickActions ? (
          <div ref={createMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setCreateMenuOpen((prev) => !prev)}
              aria-expanded={createMenuOpen}
              aria-haspopup="menu"
              aria-label="Tạo mới nhanh"
              title="Tạo mới nhanh"
              className={`focus-visible:outline-accent grid size-9 cursor-pointer place-items-center rounded-full transition-colors focus-visible:outline-2 ${
                createMenuOpen
                  ? 'bg-accent-soft text-accent'
                  : 'text-fg-muted hover:bg-surface-2 hover:text-accent'
              }`}
            >
              <Plus
                aria-hidden="true"
                className={`size-[18px] transition-transform duration-150 ${createMenuOpen ? 'rotate-45' : ''}`}
              />
            </button>

            {createMenuOpen ? (
              <div
                role="menu"
                aria-label="Tạo mới nhanh"
                className="border-line bg-surface animate-in fade-in slide-in-from-top-1.5 absolute top-full left-0 z-30 mt-2.5 w-[min(272px,calc(100vw-2rem))] rounded-2xl border p-1.5 shadow-xl duration-150"
              >
                <p className="text-fg-subtle px-3 pt-1.5 pb-1 text-xs font-semibold tracking-wider uppercase">
                  Tạo mới nhanh
                </p>
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      role="menuitem"
                      onClick={(event) => {
                        setCreateMenuOpen(false);
                        onSelectQuickAction(action, event.ctrlKey || event.metaKey);
                      }}
                      className="hover:bg-surface-2 focus-visible:outline-accent group flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors focus-visible:outline-2"
                    >
                      <span className="bg-accent-soft/75 text-accent grid size-8 shrink-0 place-items-center rounded-full">
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="text-fg group-hover:text-accent block truncate text-[13px] font-medium">
                          {action.title}
                        </span>
                        <span className="text-fg-subtle block truncate text-xs">
                          {action.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : (
          <Search aria-hidden="true" className="text-fg-subtle ml-2.5 size-4 shrink-0" />
        )}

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
          placeholder="Tìm mục, đợt xét, chương trình..."
          aria-label="Tìm nhanh mục quản lý, đợt xét tuyển, chương trình hoặc trang đang mở"
          className="text-fg placeholder:text-fg-muted/75 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none"
        />

        {query ? (
          <button
            type="button"
            onClick={() => {
              onQueryChange('');
              inputRef.current?.focus();
            }}
            aria-label="Xóa từ khóa"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors focus-visible:outline-2"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="border-line bg-surface-2/80 text-fg-subtle hidden rounded-md border px-2 py-0.5 font-sans text-xs font-medium md:inline-block"
          >
            /
          </kbd>
        )}

        {canUseAi ? (
          <button
            type="button"
            onClick={onAskAi}
            title={
              query.trim() ? `Hỏi ${assistantName} về "${query.trim()}"` : `Mở ${assistantName}`
            }
            className="border-line bg-surface-2 text-fg hover:bg-accent-soft hover:text-accent focus-visible:outline-accent inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border pr-3 pl-2 text-xs font-medium transition-colors hover:border-transparent focus-visible:outline-2 sm:h-9 sm:pr-3.5 sm:pl-2"
          >
            <AssistantRobotIcon className="size-5 shrink-0" />
            <span className="hidden min-[380px]:inline">Hỏi AI</span>
            <span className="min-[380px]:hidden">AI</span>
          </button>
        ) : null}
      </div>
    </section>
  );
}
