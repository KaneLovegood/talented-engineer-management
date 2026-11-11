'use client';

import { Check, ChevronDown, X } from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export interface DriveFilterOption {
  code: string;
  name: string;
  icon?: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
}

export interface DriveFilterDropdownProps {
  allLabel?: string;
  className?: string;
  displayValue?: string;
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  onSelect: (code: string) => void;
  options: DriveFilterOption[];
  value: string;
}

export function DriveFilterDropdown({
  allLabel = 'Tất cả',
  className,
  displayValue,
  icon: CategoryIcon,
  label,
  onSelect,
  options,
  value,
}: DriveFilterDropdownProps) {
  const isFiltered = value !== 'ALL';
  const selectedOption = options.find((opt) => opt.code === value);
  const triggerText = isFiltered ? (selectedOption?.name ?? displayValue ?? value) : label;
  const TriggerIcon = (isFiltered ? selectedOption?.icon : undefined) ?? CategoryIcon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        title={isFiltered ? `${label}: ${triggerText}` : label}
        className={cn(
          'inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium shadow-2xs transition-all outline-none select-none sm:text-sm',
          isFiltered
            ? 'bg-drive-blue-container text-drive-blue-on-container border-drive-blue/40 font-semibold'
            : 'border-slate-300/80 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700',
          className,
        )}
      >
        {TriggerIcon && (
          <TriggerIcon
            className={cn(
              'size-3.5 shrink-0',
              isFiltered && selectedOption?.iconClassName
                ? selectedOption.iconClassName
                : 'opacity-70',
            )}
          />
        )}
        <span className="max-w-[150px] truncate sm:max-w-[180px]">{triggerText}</span>
        {isFiltered ? (
          <span
            role="button"
            tabIndex={0}
            aria-label={`Xóa bộ lọc ${label}`}
            onClick={(event) => {
              event.stopPropagation();
              onSelect('ALL');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.stopPropagation();
                onSelect('ALL');
              }
            }}
            className="hover:bg-drive-blue/20 -mr-1 ml-0.5 inline-flex size-4 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <X className="size-3" />
          </span>
        ) : (
          <ChevronDown className="size-3.5 shrink-0 opacity-60" />
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        side="bottom"
        sideOffset={6}
        className="max-h-80 max-w-[320px] min-w-[220px] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-black/10 dark:border-neutral-700 dark:bg-[#1e1f20]"
      >
        <DropdownMenuItem
          onClick={() => onSelect('ALL')}
          className={cn(
            'flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-normal transition-colors outline-none select-none sm:text-sm',
            !isFiltered
              ? 'bg-drive-blue-container/40 text-drive-blue font-medium'
              : 'text-slate-800 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800',
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {CategoryIcon && <CategoryIcon className="size-4.5 shrink-0 text-slate-400" />}
            <span className="truncate">{allLabel}</span>
          </div>
          {!isFiltered && <Check className="text-drive-blue size-4 shrink-0" />}
        </DropdownMenuItem>

        {options.length > 0 && (
          <DropdownMenuSeparator className="-mx-1.5 my-1.5 h-px bg-slate-100 dark:bg-neutral-800" />
        )}

        {options.map((opt) => {
          const isSelected = value === opt.code;
          const ItemIcon = opt.icon ?? CategoryIcon;
          return (
            <DropdownMenuItem
              key={opt.code}
              onClick={() => onSelect(opt.code)}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-normal transition-colors outline-none select-none sm:text-sm',
                isSelected
                  ? 'bg-drive-blue-container/40 text-drive-blue font-medium'
                  : 'text-slate-800 hover:bg-slate-100 dark:text-neutral-200 dark:hover:bg-neutral-800',
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {ItemIcon && (
                  <ItemIcon
                    className={cn('size-4.5 shrink-0', opt.iconClassName ?? 'text-slate-500')}
                  />
                )}
                <span className="truncate">{opt.name}</span>
              </div>
              {isSelected && <Check className="text-drive-blue size-4 shrink-0" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
