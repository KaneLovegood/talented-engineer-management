'use client';

import { Calendar as CalendarIcon } from 'lucide-react';
import React, { forwardRef, useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

export interface DateInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type' | 'size'
> {
  value?: string;
  onChange?: (value: string) => void;
  error?: boolean;
  size?: 'sm' | 'md';
  containerClassName?: string;
}

/**
 * Converts ISO 'YYYY-MM-DD' or timestamp to display format 'DD/MM/YYYY'
 */
export function isoToDisplay(value?: string | null): string {
  if (!value) {
    return '';
  }
  const trimmed = value.trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-');
    return `${day}/${month}/${year}`;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) {
    return trimmed;
  }
  return trimmed;
}

/**
 * Converts display format 'DD/MM/YYYY' (or partial) to ISO 'YYYY-MM-DD'
 */
export function displayToIso(value?: string | null): string {
  if (!value) {
    return '';
  }
  const trimmed = value.trim();
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (match) {
    const [, dayStr = '', monthStr = '', yearStr = ''] = match;
    const day = parseInt(dayStr, 10);
    const month = parseInt(monthStr, 10);
    const year = parseInt(yearStr, 10);
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
      return '';
    }
    const daysInMonth = new Date(year, month, 0).getDate();
    if (day > daysInMonth) {
      return '';
    }
    const d = String(day).padStart(2, '0');
    const m = String(month).padStart(2, '0');
    return `${year}-${m}-${d}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(
  (
    {
      className = '',
      containerClassName = '',
      disabled,
      error,
      onChange,
      placeholder = 'dd/mm/yyyy',
      size = 'md',
      value = '',
      ...props
    },
    ref,
  ) => {
    const pickerInputRef = useRef<HTMLInputElement>(null);

    const [displayText, setDisplayText] = useState(() => isoToDisplay(value));

    useEffect(() => {
      setDisplayText(isoToDisplay(value));
    }, [value]);

    const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      let val = e.target.value;

      // If user pasted ISO format YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
        const iso = val.trim();
        const display = isoToDisplay(iso);
        setDisplayText(display);
        if (onChange) {
          onChange(iso);
        }
        return;
      }

      // If user pasted DD-MM-YYYY
      if (/^\d{2}-\d{2}-\d{4}$/.test(val.trim())) {
        val = val.trim().replace(/-/g, '/');
      }

      let raw = val.replace(/[^\d/]/g, '');

      // Auto-insert slashes as user types
      if (raw.length === 2 && !raw.includes('/') && !displayText.endsWith('/')) {
        raw = `${raw}/`;
      } else if (raw.length === 5 && raw.split('/').length === 2 && !displayText.endsWith('/')) {
        raw = `${raw}/`;
      }

      if (raw.length > 10) {
        raw = raw.slice(0, 10);
      }

      setDisplayText(raw);

      if (raw.length === 10) {
        const iso = displayToIso(raw);
        if (iso && onChange) {
          onChange(iso);
        }
      } else if (raw.length === 0 && onChange) {
        onChange('');
      }
    };

    const handleTextBlur = () => {
      if (!displayText) {
        if (onChange) {
          onChange('');
        }
        return;
      }
      const iso = displayToIso(displayText);
      if (iso) {
        setDisplayText(isoToDisplay(iso));
        if (onChange) {
          onChange(iso);
        }
      } else {
        setDisplayText(isoToDisplay(value));
      }
    };

    const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const iso = e.target.value;
      if (iso) {
        setDisplayText(isoToDisplay(iso));
        if (onChange) {
          onChange(iso);
        }
      } else {
        setDisplayText('');
        if (onChange) {
          onChange('');
        }
      }
    };

    const openCalendarPicker = () => {
      if (disabled) {
        return;
      }
      try {
        if (pickerInputRef.current && typeof pickerInputRef.current.showPicker === 'function') {
          pickerInputRef.current.showPicker();
        } else {
          pickerInputRef.current?.focus();
          pickerInputRef.current?.click();
        }
      } catch {
        pickerInputRef.current?.focus();
      }
    };

    const isoForPicker = displayToIso(displayText) || value?.slice(0, 10) || '';
    const isSmall = size === 'sm';

    return (
      <div className={cn('relative flex w-full items-center', containerClassName)}>
        <input
          {...props}
          ref={ref}
          type="text"
          disabled={disabled}
          value={displayText}
          onChange={handleTextChange}
          onBlur={handleTextBlur}
          placeholder={placeholder}
          maxLength={10}
          className={cn(
            'text-fg focus:border-accent focus:ring-accent/25 disabled:bg-surface-2 disabled:text-fg-subtle bg-surface placeholder:text-fg-subtle w-full font-normal transition outline-none hover:border-slate-400/80 focus:ring-1 disabled:cursor-not-allowed',
            isSmall
              ? 'h-7 rounded border px-2 pr-7 text-xs'
              : 'h-10 rounded-lg border px-3 pr-10 text-sm',
            error ? 'border-danger focus:border-danger focus:ring-danger/25' : 'border-line',
            className,
          )}
        />

        {/* Hidden native date input to trigger native calendar popover */}
        <input
          ref={pickerInputRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          min={typeof props.min === 'string' ? props.min : undefined}
          max={typeof props.max === 'string' ? props.max : undefined}
          value={isoForPicker}
          onChange={handlePickerChange}
          className={cn(
            'pointer-events-none absolute top-1/2 -z-10 -translate-y-1/2 opacity-0',
            isSmall ? 'right-1 size-5' : 'right-2.5 size-6',
          )}
        />

        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={openCalendarPicker}
          className={cn(
            'text-fg-subtle hover:text-fg absolute top-1/2 flex -translate-y-1/2 items-center justify-center rounded focus:outline-none disabled:cursor-not-allowed',
            isSmall ? 'right-1 size-5' : 'right-2.5 size-6',
          )}
          title="Chọn ngày từ lịch"
          aria-label="Chọn ngày từ lịch"
        >
          <CalendarIcon className={cn(isSmall ? 'size-3.5' : 'size-4')} />
        </button>
      </div>
    );
  },
);

DateInput.displayName = 'DateInput';
