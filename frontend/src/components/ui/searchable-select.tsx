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
      onChange(optionValue);
      setIsOpen(false);
    };

    return (
      <div ref={containerRef} className={`relative w-full ${className}`}>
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
          className={`flex h-10 w-full items-center justify-between rounded-lg border bg-white px-3 text-left text-sm transition-colors focus:outline-none ${
            disabled
              ? 'cursor-not-allowed border-[#c4c6d2] bg-[#f2f4f7] text-[#5d5f68]'
              : error
                ? 'border-[#ba1a1a] text-[#191c1e] hover:border-[#ba1a1a] focus:border-[#ba1a1a] focus:ring-3 focus:ring-[#ba1a1a]/20'
                : 'border-[#c4c6d2] text-[#191c1e] hover:border-[#91b1ff] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20'
          }`}
        >
          <span className="truncate">
            {selectedOption ? (
              <span className="flex items-center gap-1.5">
                <span>{selectedOption.label}</span>
                {selectedOption.sublabel ? (
                  <span className="text-xs text-[#747782]">({selectedOption.sublabel})</span>
                ) : null}
              </span>
            ) : (
              <span className="text-[#747782]">{placeholder}</span>
            )}
          </span>
          <ChevronDown
            className={`ml-2 size-4 shrink-0 text-[#747782] transition-transform ${
              isOpen ? 'rotate-180 text-[#002b6b]' : ''
            }`}
          />
        </button>

        {isOpen && !disabled ? (
          <div className="animate-in fade-in-50 slide-in-from-top-1 absolute z-50 mt-1 max-h-64 w-full min-w-[240px] overflow-hidden rounded-lg border border-[#c4c6d2] bg-white shadow-lg ring-1 ring-black/5">
            {/* Search Header */}
            <div className="flex items-center border-b border-[#c4c6d2] bg-[#f7f9fc] px-3 py-2">
              <Search className="mr-2 size-4 shrink-0 text-[#747782]" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#747782]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="ml-1 rounded p-0.5 text-[#747782] hover:bg-[#e0e3e6] hover:text-[#191c1e]"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>

            {/* Options List */}
            <div className="max-h-48 overflow-y-auto p-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[#747782]">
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
                          ? 'bg-[#f4f7ff] font-medium text-[#002b6b]'
                          : 'text-[#191c1e] hover:bg-[#f2f4f7]'
                      }`}
                    >
                      <span className="truncate pr-2">
                        {opt.label}
                        {opt.sublabel ? (
                          <span className="ml-1.5 text-xs text-[#747782]">({opt.sublabel})</span>
                        ) : null}
                      </span>
                      {isSelected ? <Check className="size-4 shrink-0 text-[#002b6b]" /> : null}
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
