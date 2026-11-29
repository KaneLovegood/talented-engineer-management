'use client';

import { Calendar as CalendarIcon, X } from 'lucide-react';
import React, { forwardRef, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

import { AnchoredFloatingPortal } from './anchored-floating-portal';
import { displayToIso, isoToDisplay, normalizeIsoBound, parseIsoDate } from './date-input-utils';
import { DatePickerCalendar } from './date-picker-calendar';

export { displayToIso, isoToDisplay };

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

const MOBILE_MEDIA_QUERY = '(max-width: 639px)';
const subscribeNoop = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

function subscribeMobileViewport(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mediaQueryList = window.matchMedia(MOBILE_MEDIA_QUERY);
  mediaQueryList.addEventListener('change', onStoreChange);
  return () => mediaQueryList.removeEventListener('change', onStoreChange);
}

function getMobileViewportSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function useIsMobileViewport(): boolean {
  return useSyncExternalStore(subscribeMobileViewport, getMobileViewportSnapshot, () => false);
}

export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(
  (
    {
      className = '',
      containerClassName = '',
      disabled,
      error,
      max,
      min,
      onBlur,
      onChange,
      placeholder = 'dd/mm/yyyy',
      size = 'md',
      value = '',
      ...props
    },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const textInputRef = useRef<HTMLInputElement | null>(null);
    const triggerButtonRef = useRef<HTMLButtonElement>(null);

    const isClient = useIsClient();
    const isMobile = useIsMobileViewport();

    const [isOpen, setIsOpen] = useState(false);
    const [prevValue, setPrevValue] = useState(value);
    const [displayText, setDisplayText] = useState(() => isoToDisplay(value));

    if (prevValue !== value) {
      setPrevValue(value);
      setDisplayText(isoToDisplay(value));
    }

    const minIso = normalizeIsoBound(min);
    const maxIso = normalizeIsoBound(max);
    const rawCandidate = displayToIso(displayText) || value.slice(0, 10);
    const selectedIso = parseIsoDate(rawCandidate) ? rawCandidate : '';
    const isMobileSheetOpen = isOpen && !disabled && isMobile && isClient;

    useEffect(() => {
      if (!isMobileSheetOpen) {
        return;
      }
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }, [isMobileSheetOpen]);

    useEffect(() => {
      if (!isMobileSheetOpen) {
        return;
      }
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          setIsOpen(false);
          triggerButtonRef.current?.focus();
        }
      };
      window.addEventListener('keydown', handleKeyDown, true);
      return () => {
        window.removeEventListener('keydown', handleKeyDown, true);
      };
    }, [isMobileSheetOpen]);

    const setMergedInputRef = (node: HTMLInputElement | null) => {
      textInputRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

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

    const handleTextBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      if (!displayText) {
        if (onChange) {
          onChange('');
        }
        onBlur?.(e);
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
      onBlur?.(e);
    };

    const handleTogglePicker = () => {
      if (disabled) {
        return;
      }
      if (!isOpen && isMobile) {
        textInputRef.current?.blur();
      }
      setIsOpen((prev) => !prev);
    };

    const handleSelectCalendarDate = (iso: string) => {
      setDisplayText(isoToDisplay(iso));
      onChange?.(iso);
      setIsOpen(false);
    };

    const handleClearCalendarDate = () => {
      setDisplayText('');
      onChange?.('');
      setIsOpen(false);
    };

    const isSmall = size === 'sm';

    return (
      <div
        ref={containerRef}
        className={cn('relative flex w-full items-center', containerClassName)}
      >
        <input
          autoComplete="off"
          inputMode="numeric"
          {...props}
          ref={setMergedInputRef}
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

        <button
          ref={triggerButtonRef}
          type="button"
          disabled={disabled}
          onClick={handleTogglePicker}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-label="Chọn ngày từ lịch"
          title="Chọn ngày từ lịch"
          className={cn(
            'text-fg-subtle hover:text-fg focus-visible:ring-accent/40 absolute top-1/2 flex -translate-y-1/2 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed',
            isSmall ? 'right-1 size-5' : 'right-1 size-8 sm:right-1.5 sm:size-7',
          )}
        >
          <CalendarIcon className={cn(isSmall ? 'size-3.5' : 'size-4')} aria-hidden="true" />
        </button>

        {isMobileSheetOpen
          ? createPortal(
              <div
                className="animate-in fade-in fixed inset-0 z-[220] flex items-end justify-center bg-slate-950/50 backdrop-blur-[1px] duration-150 dark:bg-black/65"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                }}
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Chọn ngày"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="border-line bg-surface animate-in slide-in-from-bottom-4 max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border-x border-t px-3.5 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl duration-200"
                >
                  <div
                    aria-hidden="true"
                    className="bg-line-strong/60 mx-auto mb-2 h-1 w-10 rounded-full"
                  />
                  <div className="border-line/70 mb-2.5 flex items-center justify-between gap-2 border-b pb-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-fg text-sm font-semibold">Chọn ngày</span>
                      {selectedIso ? (
                        <span className="bg-accent-soft text-accent rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                          {isoToDisplay(selectedIso)}
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        triggerButtonRef.current?.focus();
                      }}
                      aria-label="Đóng lịch"
                      className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  <DatePickerCalendar
                    isMobile
                    selectedIso={selectedIso}
                    minIso={minIso}
                    maxIso={maxIso}
                    onSelectDate={handleSelectCalendarDate}
                    onClear={handleClearCalendarDate}
                  />
                </div>
              </div>,
              document.body,
            )
          : null}

        <AnchoredFloatingPortal
          open={isOpen && !disabled && !isMobile}
          anchorRef={containerRef}
          onDismiss={() => setIsOpen(false)}
          align="end"
          sideOffset={6}
          collisionPadding={12}
          maxHeight={420}
          role="dialog"
          aria-label="Chọn ngày"
          className="border-line bg-surface animate-in fade-in-0 zoom-in-95 w-[296px] overflow-y-auto rounded-2xl border p-3.5 shadow-xl duration-100"
        >
          <DatePickerCalendar
            isMobile={false}
            selectedIso={selectedIso}
            minIso={minIso}
            maxIso={maxIso}
            onSelectDate={handleSelectCalendarDate}
            onClear={handleClearCalendarDate}
          />
        </AnchoredFloatingPortal>
      </div>
    );
  },
);

DateInput.displayName = 'DateInput';
