'use client';

import { Calendar as CalendarIcon } from 'lucide-react';
import React, { forwardRef, useEffect, useRef, useState } from 'react';

export interface DateInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type'
> {
  value?: string;
  onChange?: (value: string) => void;
  error?: boolean;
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
    const [, day = '', month = '', year = ''] = match;
    const d = day.padStart(2, '0');
    const m = month.padStart(2, '0');
    return `${year}-${m}-${d}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(
  (
    { className = '', disabled, error, onChange, placeholder = 'dd/mm/yyyy', value = '', ...props },
    ref,
  ) => {
    const pickerInputRef = useRef<HTMLInputElement>(null);

    const [displayText, setDisplayText] = useState(() => isoToDisplay(value));

    useEffect(() => {
      setDisplayText(isoToDisplay(value));
    }, [value]);

    const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      let raw = e.target.value.replace(/[^\d/]/g, '');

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
      }
    };

    const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const iso = e.target.value;
      if (iso) {
        setDisplayText(isoToDisplay(iso));
        if (onChange) {
          onChange(iso);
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

    return (
      <div className="relative flex w-full items-center">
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
          className={`text-fg focus:border-accent focus:ring-accent/25 disabled:bg-surface-2 disabled:text-fg-subtle bg-surface placeholder:text-fg-subtle h-10 w-full rounded-lg border pr-10 pl-3 text-sm font-normal transition outline-none hover:border-slate-400/80 focus:ring-1 disabled:cursor-not-allowed ${
            error ? 'border-danger focus:border-danger focus:ring-danger/25' : 'border-line'
          } ${className}`}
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
          className="pointer-events-none absolute inset-0 -z-10 size-full opacity-0"
        />

        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={openCalendarPicker}
          className="text-fg-subtle hover:text-fg absolute right-2.5 flex size-6 items-center justify-center rounded focus:outline-none disabled:cursor-not-allowed"
          title="Chọn ngày từ lịch"
        >
          <CalendarIcon className="size-4" />
        </button>
      </div>
    );
  },
);

DateInput.displayName = 'DateInput';
