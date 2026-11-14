'use client';

import { Check, ChevronDown, Search, X } from 'lucide-react';
import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface SearchableSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

export interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: boolean | string;
  className?: string;
  id?: string;
  clearable?: boolean;
  align?: 'left' | 'right';
  variant?: 'default' | 'plain';
  formatSelectedLabel?: (option: SearchableSelectOption) => React.ReactNode;
}

function removeVietnameseTones(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export const SearchableSelect = React.forwardRef<HTMLButtonElement, SearchableSelectProps>(
  (
    {
      options,
      value,
      onChange,
      placeholder = 'Chọn...',
      searchPlaceholder = 'Tìm kiếm...',
      disabled = false,
      required = false,
      error = false,
      className = '',
      id,
      clearable = false,
      align = 'left',
      variant = 'default',
      formatSelectedLabel,
    },
    ref,
  ) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const selectedOption = useMemo(
      () => options.find((opt) => opt.value === value),
      [options, value],
    );

    const filteredOptions = useMemo(() => {
      if (!searchQuery.trim()) {
        return options;
      }
      const normalizedQuery = removeVietnameseTones(searchQuery.trim());
      return options.filter((opt) => {
        const matchLabel = removeVietnameseTones(opt.label).includes(normalizedQuery);
        const matchSub = opt.sublabel
          ? removeVietnameseTones(opt.sublabel).includes(normalizedQuery)
          : false;
        const matchValue = removeVietnameseTones(opt.value).includes(normalizedQuery);
        return matchLabel || matchSub || matchValue;
      });
    }, [options, searchQuery]);

    useEffect(() => {
      function handleClickOutside(event: MouseEvent) {
        if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
          setIsOpen(false);
        }
      }
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }, []);

    useEffect(() => {
      if (isOpen && searchInputRef.current) {
        searchInputRef.current.focus();
      } else if (!isOpen) {
        setSearchQuery('');
      }
    }, [isOpen]);

    const handleSelect = (optionValue: string) => {
      if (clearable && optionValue === value) {
        onChange('');
      } else {
        onChange(optionValue);
      }
      setIsOpen(false);
    };

    const isPlain = variant === 'plain';

    let stateClassName =
      'border-line text-fg focus:border-accent focus:ring-accent/25 hover:border-slate-400/80 focus:ring-1';
    if (disabled) {
      stateClassName = isPlain
        ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
        : 'border-line bg-surface-2 text-fg-subtle cursor-not-allowed';
    } else if (error) {
      stateClassName = isPlain
        ? 'text-danger'
        : 'border-danger text-fg hover:border-danger focus:border-danger focus:ring-danger/25 focus:ring-1';
    } else if (isPlain) {
      stateClassName =
        'text-slate-900 dark:text-slate-100 hover:text-drive-blue focus-visible:ring-2 focus-visible:ring-drive-blue/20 rounded-md';
    }

    return (
      <div ref={containerRef} className={`relative w-full ${isOpen ? 'z-30' : ''} ${className}`}>
        {/* Hidden native input for form validation if required */}
        {required ? (
          <input
            tabIndex={-1}
            required={required}
            value={value}
            onChange={() => {}}
            className="pointer-events-none absolute inset-0 size-full opacity-0"
          />
        ) : null}

        <button
          ref={ref}
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen((prev) => !prev)}
          className={
            isPlain
              ? `group inline-flex max-w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent px-0 py-0.5 text-left transition-colors focus:outline-none ${stateClassName}`
              : `bg-surface flex h-10 w-full items-center justify-between rounded-lg border px-3 text-left text-sm transition-colors focus:outline-none ${stateClassName}`
          }
        >
          <span className="truncate">
            {selectedOption ? (
              isPlain ? (
                formatSelectedLabel ? (
                  <span className="text-base font-bold sm:text-lg">
                    {formatSelectedLabel(selectedOption)}
                  </span>
                ) : (
                  <span className="text-base font-bold sm:text-lg">{selectedOption.label}</span>
                )
              ) : (
                <span className="flex items-center gap-1.5">
                  <span>{selectedOption.label}</span>
                  {selectedOption.sublabel ? (
                    <span className="text-fg-subtle text-xs">({selectedOption.sublabel})</span>
                  ) : null}
                </span>
              )
            ) : (
              <span
                className={
                  isPlain
                    ? 'text-base font-medium text-slate-400 sm:text-lg dark:text-slate-500'
                    : 'text-fg-subtle'
                }
              >
                {placeholder}
              </span>
            )}
          </span>
          <div className={`${isPlain ? '' : 'ml-2'} flex shrink-0 items-center gap-1`}>
            {clearable && value && !disabled ? (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    onChange('');
                  }
                }}
                className="text-fg-subtle hover:text-fg cursor-pointer rounded p-0.5 transition-colors"
                title="Xóa lựa chọn"
              >
                <X className="size-3.5" />
              </span>
            ) : null}
            <ChevronDown
              className={`size-4 shrink-0 transition-transform ${
                isOpen
                  ? 'text-drive-blue rotate-180'
                  : isPlain
                    ? 'text-slate-400 transition-colors group-hover:text-slate-600 dark:text-slate-500'
                    : 'text-fg-subtle'
              }`}
            />
          </div>
        </button>

        {isOpen && !disabled ? (
          <div
            className={`animate-in fade-in-50 slide-in-from-top-1 border-line bg-surface absolute z-50 mt-1 max-h-64 w-full min-w-[240px] overflow-hidden rounded-lg border shadow-lg ring-1 ring-black/5 ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            {/* Search Header */}
            <div className="border-line bg-surface-2 flex items-center border-b px-3 py-2">
              <Search className="text-fg-subtle mr-2 size-4 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="placeholder:text-fg-subtle w-full bg-transparent text-sm outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-fg-subtle hover:bg-surface-3 hover:text-fg ml-1 rounded p-0.5"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            {/* Options List */}
            <div className="max-h-48 overflow-y-auto p-1">
              {filteredOptions.length === 0 ? (
                <div className="text-fg-subtle px-3 py-4 text-center text-xs">
                  Không tìm thấy kết quả phù hợp
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        isSelected
                          ? 'bg-accent-soft/30 text-accent font-medium'
                          : 'text-fg hover:bg-surface-2'
                      }`}
                    >
                      <span className="truncate pr-2">
                        {opt.label}
                        {opt.sublabel ? (
                          <span className="text-fg-subtle ml-1.5 text-xs">({opt.sublabel})</span>
                        ) : null}
                      </span>
                      {isSelected ? <Check className="text-accent size-4 shrink-0" /> : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : null}
      </div>
    );
  },
);

SearchableSelect.displayName = 'SearchableSelect';
