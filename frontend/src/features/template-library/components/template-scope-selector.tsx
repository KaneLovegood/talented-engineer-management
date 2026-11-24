'use client';

import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { Scope } from '@/features/template-library/components/template-builder.types';
import { cn } from '@/lib/utils';

type ScopeLevel = Scope['publicationScope'];

interface PickerOption {
  badge?: string;
  label: string;
  value: string;
}

interface SearchableScopePickerProps {
  emptyText: string;
  label: string;
  onChange: (value: string) => void;
  options: PickerOption[];
  placeholder: string;
  searchPlaceholder: string;
  value: string;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function SearchableScopePicker({
  emptyText,
  label,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  value,
}: SearchableScopePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((option) => option.value === value) ?? null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && options.length > 5) {
      inputRef.current?.focus();
    }
    if (!isOpen) {
      setQuery('');
    }
  }, [isOpen, options.length]);

  const filtered = useMemo(() => {
    const normalized = normalizeSearch(query);
    if (!normalized) {
      return options;
    }
    return options.filter(
      (option) =>
        normalizeSearch(option.label).includes(normalized) ||
        (option.badge ? normalizeSearch(option.badge).includes(normalized) : false),
    );
  }, [options, query]);

  return (
    <div ref={containerRef} className="relative flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'flex h-9.5 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-xs font-medium transition-colors outline-none sm:text-sm dark:bg-neutral-900',
          isOpen
            ? 'border-drive-blue ring-2 ring-blue-500/15'
            : 'border-slate-300/90 hover:border-slate-400 dark:border-neutral-700 dark:hover:border-neutral-600',
        )}
      >
        <span
          className={cn(
            'truncate',
            selected
              ? 'text-slate-900 dark:text-neutral-100'
              : 'font-normal text-slate-400 dark:text-neutral-500',
          )}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'size-4 shrink-0 text-slate-400 transition-transform duration-150',
            isOpen && 'rotate-180',
          )}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="animate-in fade-in-0 zoom-in-95 absolute top-full left-0 z-30 mt-1.5 w-full min-w-[240px] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.12)] duration-100 dark:border-neutral-700 dark:bg-neutral-900"
        >
          {options.length > 5 && (
            <div className="relative mb-1.5 px-0.5 pt-0.5">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={searchPlaceholder}
                className="bg-drive-card/70 focus:border-drive-blue h-8 w-full rounded-lg border border-slate-200/90 pr-2.5 pl-8 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:bg-white dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              />
            </div>
          )}

          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-slate-400 dark:text-neutral-500">
                {emptyText}
              </p>
            ) : (
              filtered.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(option.value);
                      setIsOpen(false);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors outline-none',
                      isSelected
                        ? 'bg-drive-blue-container/40 text-drive-blue font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                        : 'font-medium text-slate-700 hover:bg-slate-50 dark:text-neutral-200 dark:hover:bg-neutral-800/70',
                    )}
                  >
                    <span className="truncate">{option.label}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {option.badge && (
                        <span className="text-[10px] font-medium text-slate-400 dark:text-neutral-500">
                          {option.badge}
                        </span>
                      )}
                      {isSelected && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ScopeCheckTile({
  checked,
  disabled = false,
  label,
  onClick,
  subLabel,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  subLabel?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/25',
        disabled
          ? 'cursor-not-allowed border-slate-200/80 bg-slate-50/70 text-slate-400 opacity-55 dark:border-neutral-800 dark:bg-neutral-900/40 dark:text-neutral-500'
          : checked
            ? 'border-drive-blue/45 bg-drive-blue-container/45 text-drive-blue cursor-pointer font-semibold dark:border-blue-500/45 dark:bg-blue-950/55 dark:text-blue-200'
            : 'cursor-pointer border-slate-200/90 bg-white font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-4 shrink-0 place-items-center rounded-full border-2 transition-colors',
          checked
            ? 'border-drive-blue bg-white dark:border-blue-400 dark:bg-neutral-900'
            : 'border-slate-300 bg-white dark:border-neutral-600 dark:bg-neutral-900',
        )}
      >
        {checked && <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" />}
      </span>
      <span>{label}</span>
      {subLabel && !disabled && (
        <span
          className={cn(
            'max-w-44 truncate border-l pl-2 text-xs font-normal',
            checked
              ? 'border-blue-300/70 text-blue-700 dark:border-blue-700/70 dark:text-blue-200/90'
              : 'border-slate-200 text-slate-500 dark:border-neutral-700 dark:text-neutral-400',
          )}
        >
          {subLabel}
        </span>
      )}
    </button>
  );
}

interface TemplateScopeSelectorProps {
  isLoading?: boolean;
  isSystemAdmin: boolean;
  onChange: (value: string) => void;
  scopes: Scope[];
  value: string;
}

/**
 * Scope selector tailored to user role:
 * - Non-admin roles: 3 clean checkbox-style tiles (`Ngành`, `Khoa`, `Toàn trường`) bound to their
 *   assigned unit(s), with unauthorized levels visibly disabled.
 * - Admin (`SYSTEM_ADMINISTRATOR`): same 3 check-tiles + progressive cascading picker underneath
 *   (`Khoa` picker for `DEPARTMENT`; `Lọc theo Khoa → Chọn Ngành` for `SECTOR`).
 */
export function TemplateScopeSelector({
  isLoading = false,
  isSystemAdmin,
  onChange,
  scopes,
  value,
}: TemplateScopeSelectorProps) {
  const [facultyFilter, setFacultyFilter] = useState('');

  const schoolScope = useMemo(
    () => scopes.find((scope) => scope.publicationScope === 'SCHOOL_WIDE') ?? null,
    [scopes],
  );
  const departmentScopes = useMemo(
    () => scopes.filter((scope) => scope.publicationScope === 'DEPARTMENT'),
    [scopes],
  );
  const sectorScopes = useMemo(
    () => scopes.filter((scope) => scope.publicationScope === 'SECTOR'),
    [scopes],
  );

  const selectedScope = scopes.find((scope) => scope.value === value) ?? null;
  const activeLevel: ScopeLevel | null = selectedScope?.publicationScope ?? null;

  useEffect(() => {
    if (selectedScope?.publicationScope === 'SECTOR' && selectedScope.parentFacultyCode) {
      setFacultyFilter((prev) => prev || selectedScope.parentFacultyCode || '');
    }
  }, [selectedScope]);

  const facultyFilterOptions = useMemo<PickerOption[]>(
    () => [
      { value: '', label: 'Tất cả các khoa' },
      ...departmentScopes.map((scope) => ({
        value: scope.facultyCode ?? '',
        label: scope.label,
      })),
    ],
    [departmentScopes],
  );

  const filteredSectorOptions = useMemo<PickerOption[]>(() => {
    const items = facultyFilter
      ? sectorScopes.filter((scope) => scope.parentFacultyCode === facultyFilter)
      : sectorScopes;
    return items.map((scope) => ({
      value: scope.value,
      label: scope.label,
      badge: !facultyFilter ? scope.parentFacultyCode : undefined,
    }));
  }, [facultyFilter, sectorScopes]);

  const departmentOptions = useMemo<PickerOption[]>(
    () => departmentScopes.map((scope) => ({ value: scope.value, label: scope.label })),
    [departmentScopes],
  );

  if (scopes.length === 0 || (isLoading && isSystemAdmin && scopes.length <= 1)) {
    return (
      <div className="bg-drive-card inline-flex h-10 items-center rounded-xl border border-slate-200/80 px-3.5 text-xs font-medium text-slate-500 dark:border-neutral-700 dark:bg-neutral-800/70 dark:text-neutral-400">
        Đang tải danh sách phạm vi lưu mẫu...
      </div>
    );
  }

  const handleSelectLevel = (level: ScopeLevel) => {
    if (level === 'SCHOOL_WIDE' && schoolScope) {
      onChange(schoolScope.value);
      return;
    }
    if (level === 'DEPARTMENT' && departmentScopes.length > 0) {
      const existing =
        selectedScope?.publicationScope === 'DEPARTMENT'
          ? selectedScope
          : (departmentScopes.find((scope) => scope.facultyCode === facultyFilter) ??
            departmentScopes[0]);
      onChange(existing.value);
      return;
    }
    if (level === 'SECTOR' && sectorScopes.length > 0) {
      const existing =
        selectedScope?.publicationScope === 'SECTOR'
          ? selectedScope
          : ((facultyFilter
              ? sectorScopes.find((scope) => scope.parentFacultyCode === facultyFilter)
              : null) ?? sectorScopes[0]);
      if (existing.parentFacultyCode) {
        setFacultyFilter(existing.parentFacultyCode);
      }
      onChange(existing.value);
    }
  };

  const handleFacultyFilterChange = (nextFacultyCode: string) => {
    setFacultyFilter(nextFacultyCode);
    if (activeLevel !== 'SECTOR') {
      return;
    }
    const candidates = nextFacultyCode
      ? sectorScopes.filter((scope) => scope.parentFacultyCode === nextFacultyCode)
      : sectorScopes;
    if (candidates.length > 0 && !candidates.some((scope) => scope.value === value)) {
      onChange(candidates[0].value);
    }
  };

  const showDepartmentSubPicker =
    activeLevel === 'DEPARTMENT' && (isSystemAdmin || departmentScopes.length > 1);
  const showSectorSubPicker =
    activeLevel === 'SECTOR' && (isSystemAdmin || sectorScopes.length > 1);

  return (
    <div className="space-y-2.5">
      <div role="radiogroup" aria-label="Phạm vi lưu mẫu" className="flex flex-wrap gap-2">
        {isSystemAdmin ? (
          <>
            <ScopeCheckTile
              checked={activeLevel === 'SCHOOL_WIDE'}
              disabled={!schoolScope}
              label="Toàn trường"
              onClick={() => handleSelectLevel('SCHOOL_WIDE')}
            />
            <ScopeCheckTile
              checked={activeLevel === 'DEPARTMENT'}
              disabled={departmentScopes.length === 0}
              label="Theo Khoa"
              onClick={() => handleSelectLevel('DEPARTMENT')}
            />
            <ScopeCheckTile
              checked={activeLevel === 'SECTOR'}
              disabled={sectorScopes.length === 0}
              label="Theo Ngành"
              onClick={() => handleSelectLevel('SECTOR')}
            />
          </>
        ) : (
          <>
            <ScopeCheckTile
              checked={activeLevel === 'SECTOR'}
              disabled={sectorScopes.length === 0}
              label="Ngành"
              subLabel={sectorScopes.length === 1 ? sectorScopes[0].label : undefined}
              onClick={() => handleSelectLevel('SECTOR')}
            />
            <ScopeCheckTile
              checked={activeLevel === 'DEPARTMENT'}
              disabled={departmentScopes.length === 0}
              label="Khoa"
              subLabel={departmentScopes.length === 1 ? departmentScopes[0].label : undefined}
              onClick={() => handleSelectLevel('DEPARTMENT')}
            />
            <ScopeCheckTile
              checked={activeLevel === 'SCHOOL_WIDE'}
              disabled={!schoolScope}
              label="Toàn trường"
              onClick={() => handleSelectLevel('SCHOOL_WIDE')}
            />
          </>
        )}
      </div>

      {showDepartmentSubPicker && (
        <div className="bg-drive-card/55 animate-in fade-in-0 slide-in-from-top-1 flex max-w-xl flex-col gap-3 rounded-xl border border-slate-200/80 p-3 duration-150 sm:flex-row dark:border-neutral-800 dark:bg-neutral-900/60">
          <SearchableScopePicker
            emptyText="Không tìm thấy khoa phù hợp."
            label="Chọn Khoa áp dụng *"
            onChange={onChange}
            options={departmentOptions}
            placeholder="Chọn khoa..."
            searchPlaceholder="Tìm khoa..."
            value={value}
          />
        </div>
      )}

      {showSectorSubPicker && (
        <div className="bg-drive-card/55 animate-in fade-in-0 slide-in-from-top-1 grid max-w-2xl grid-cols-1 gap-3 rounded-xl border border-slate-200/80 p-3 duration-150 sm:grid-cols-2 dark:border-neutral-800 dark:bg-neutral-900/60">
          {isSystemAdmin && departmentScopes.length > 0 && (
            <SearchableScopePicker
              emptyText="Không tìm thấy khoa phù hợp."
              label="Lọc theo Khoa"
              onChange={handleFacultyFilterChange}
              options={facultyFilterOptions}
              placeholder="Tất cả các khoa"
              searchPlaceholder="Tìm khoa..."
              value={facultyFilter}
            />
          )}
          <SearchableScopePicker
            emptyText="Không có ngành phù hợp trong khoa đã chọn."
            label="Chọn Ngành áp dụng *"
            onChange={(nextValue) => {
              const picked = sectorScopes.find((scope) => scope.value === nextValue);
              if (picked?.parentFacultyCode) {
                setFacultyFilter(picked.parentFacultyCode);
              }
              onChange(nextValue);
            }}
            options={filteredSectorOptions}
            placeholder="Chọn ngành..."
            searchPlaceholder="Tìm ngành..."
            value={value}
          />
        </div>
      )}

      <p className="text-xs text-slate-500 dark:text-neutral-400">
        Chỉ tài khoản quản trị viên mới có quyền chọn các khoa và ngành khác.
      </p>
    </div>
  );
}
