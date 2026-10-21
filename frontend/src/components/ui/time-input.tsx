'use client';

import { Check, Clock } from 'lucide-react';
import React, { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';

export interface TimeInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'type'
> {
  value?: string; // Format "HH:mm" (24-hour), e.g. "23:59"
  onChange?: (value: string) => void;
  error?: boolean;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

// 3 chu kỳ lặp để cuộn vòng tròn vô tận (Set 0, Set 1 [chính giữa], Set 2)
const SETS = [0, 1, 2];
const ITEM_HEIGHT = 32; // Chiều cao mỗi nút (h-8 = 32px)
const HOUR_CYCLE_HEIGHT = 24 * ITEM_HEIGHT; // 768px
const MINUTE_CYCLE_HEIGHT = 60 * ITEM_HEIGHT; // 1920px

const QUICK_PRESETS = [
  { time: '23:59', label: '23:59' },
  { time: '17:00', label: '17:00' },
  { time: '12:00', label: '12:00' },
];

function parseTime(val?: string | null): { hour: string; minute: string } {
  if (!val) {
    return { hour: '23', minute: '59' };
  }
  const parts = val.trim().split(':');
  const rawH = parseInt(parts[0] ?? '23', 10);
  const rawM = parseInt(parts[1] ?? '59', 10);
  const h = isNaN(rawH) || rawH < 0 || rawH > 23 ? '23' : String(rawH).padStart(2, '0');
  const m = isNaN(rawM) || rawM < 0 || rawM > 59 ? '59' : String(rawM).padStart(2, '0');
  return { hour: h, minute: m };
}

export const TimeInput = forwardRef<HTMLInputElement, TimeInputProps>(
  (
    {
      className = '',
      disabled = false,
      error = false,
      id,
      onChange,
      placeholder = 'hh:mm',
      value = '23:59',
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const containerRef = useRef<HTMLDivElement>(null);
    const hourListRef = useRef<HTMLDivElement>(null);
    const minuteListRef = useRef<HTMLDivElement>(null);

    const [isOpen, setIsOpen] = useState(false);
    const [prevValue, setPrevValue] = useState(value);
    const [displayText, setDisplayText] = useState(() => value ?? '');

    if (prevValue !== value) {
      setPrevValue(value);
      setDisplayText(value ?? '');
    }

    const { hour: currentHour, minute: currentMinute } = useMemo(() => parseTime(value), [value]);

    // Click outside & Escape key listener
    useEffect(() => {
      if (!isOpen) {
        return;
      }
      const handlePointerDown = (e: PointerEvent) => {
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
          setIsOpen(false);
        }
      };
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setIsOpen(false);
        }
      };
      document.addEventListener('pointerdown', handlePointerDown);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('pointerdown', handlePointerDown);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [isOpen]);

    // Khởi tạo vị trí cuộn ở chu kỳ giữa (Set 1) để cuộn vòng tròn mượt mà cả 2 chiều
    useEffect(() => {
      if (!isOpen) {
        return;
      }
      const hIdx = parseInt(currentHour, 10);
      const mIdx = parseInt(currentMinute, 10);
      const safeH = isNaN(hIdx) ? 23 : Math.min(Math.max(0, hIdx), 23);
      const safeM = isNaN(mIdx) ? 59 : Math.min(Math.max(0, mIdx), 59);

      if (hourListRef.current) {
        const containerH = hourListRef.current.clientHeight || 176;
        hourListRef.current.scrollTop =
          HOUR_CYCLE_HEIGHT + safeH * ITEM_HEIGHT - containerH / 2 + ITEM_HEIGHT / 2;
      }
      if (minuteListRef.current) {
        const containerM = minuteListRef.current.clientHeight || 176;
        minuteListRef.current.scrollTop =
          MINUTE_CYCLE_HEIGHT + safeM * ITEM_HEIGHT - containerM / 2 + ITEM_HEIGHT / 2;
      }
    }, [isOpen, currentHour, currentMinute]);

    // Xử lý cuộn vòng tròn vô tận (Infinite circular scroll) cho cột Giờ
    const handleHourScroll = () => {
      const el = hourListRef.current;
      if (!el) {
        return;
      }
      if (el.scrollTop < HOUR_CYCLE_HEIGHT * 0.4) {
        el.scrollTop += HOUR_CYCLE_HEIGHT;
      } else if (el.scrollTop > HOUR_CYCLE_HEIGHT * 1.6) {
        el.scrollTop -= HOUR_CYCLE_HEIGHT;
      }
    };

    // Xử lý cuộn vòng tròn vô tận cho cột Phút
    const handleMinuteScroll = () => {
      const el = minuteListRef.current;
      if (!el) {
        return;
      }
      if (el.scrollTop < MINUTE_CYCLE_HEIGHT * 0.4) {
        el.scrollTop += MINUTE_CYCLE_HEIGHT;
      } else if (el.scrollTop > MINUTE_CYCLE_HEIGHT * 1.6) {
        el.scrollTop -= MINUTE_CYCLE_HEIGHT;
      }
    };

    const commitTime = (h: string, m: string) => {
      const formatted = `${h}:${m}`;
      setDisplayText(formatted);
      onChange?.(formatted);
    };

    const handleHourClick = (h: string, e: React.MouseEvent<HTMLButtonElement>) => {
      commitTime(h, currentMinute);
      e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    const handleMinuteClick = (m: string, e: React.MouseEvent<HTMLButtonElement>) => {
      commitTime(currentHour, m);
      e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };

    const handlePresetClick = (presetTime: string) => {
      const { hour, minute } = parseTime(presetTime);
      commitTime(hour, minute);
      const hIdx = parseInt(hour, 10);
      const mIdx = parseInt(minute, 10);
      if (hourListRef.current) {
        const containerH = hourListRef.current.clientHeight || 176;
        hourListRef.current.scrollTo({
          top: HOUR_CYCLE_HEIGHT + hIdx * ITEM_HEIGHT - containerH / 2 + ITEM_HEIGHT / 2,
          behavior: 'smooth',
        });
      }
      if (minuteListRef.current) {
        const containerM = minuteListRef.current.clientHeight || 176;
        minuteListRef.current.scrollTo({
          top: MINUTE_CYCLE_HEIGHT + mIdx * ITEM_HEIGHT - containerM / 2 + ITEM_HEIGHT / 2,
          behavior: 'smooth',
        });
      }
    };

    const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      let raw = e.target.value.replace(/[^\d:]/g, '');

      // Auto-insert colon after 2 digits
      if (raw.length === 2 && !raw.includes(':') && !displayText.endsWith(':')) {
        raw = `${raw}:`;
      }
      if (raw.length > 5) {
        raw = raw.slice(0, 5);
      }

      setDisplayText(raw);

      if (raw.length === 5) {
        const parts = raw.split(':');
        const h = parseInt(parts[0] ?? '', 10);
        const m = parseInt(parts[1] ?? '', 10);
        if (!isNaN(h) && !isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
          commitTime(String(h).padStart(2, '0'), String(m).padStart(2, '0'));
        }
      }
    };

    const handleTextBlur = () => {
      if (!displayText || displayText.length < 5) {
        setDisplayText(value ?? '23:59');
        return;
      }
      const parts = displayText.split(':');
      const h = parseInt(parts[0] ?? '', 10);
      const m = parseInt(parts[1] ?? '', 10);
      if (!isNaN(h) && !isNaN(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        commitTime(String(h).padStart(2, '0'), String(m).padStart(2, '0'));
      } else {
        setDisplayText(value ?? '23:59');
      }
    };

    return (
      <div ref={containerRef} className="relative w-full">
        {/* Custom Input */}
        <div className="relative flex w-full items-center">
          <input
            {...props}
            ref={ref}
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            disabled={disabled}
            value={displayText}
            onChange={handleTextChange}
            onBlur={handleTextBlur}
            onFocus={() => !disabled && setIsOpen(true)}
            placeholder={placeholder}
            maxLength={5}
            className={`border-line bg-surface text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/25 disabled:bg-surface-2 disabled:text-fg-subtle h-10 w-full rounded-lg border pr-10 pl-3 text-sm font-normal transition outline-none hover:border-slate-400/80 focus:ring-1 disabled:cursor-not-allowed ${
              error ? 'border-danger focus:border-danger focus:ring-danger/25' : ''
            } ${className}`}
          />

          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => !disabled && setIsOpen((prev) => !prev)}
            className="text-fg-subtle hover:text-fg absolute right-2.5 flex size-6 items-center justify-center rounded focus:outline-none disabled:cursor-not-allowed"
            title="Chọn giờ"
          >
            <Clock className="size-4" />
          </button>
        </div>

        {/* Custom Circular Popover */}
        {isOpen && !disabled && (
          <div
            role="dialog"
            aria-label="Chọn giờ và phút"
            className="border-line bg-surface animate-in fade-in-0 zoom-in-95 absolute top-full right-0 z-50 mt-1.5 w-64 rounded-2xl border p-3 shadow-xl backdrop-blur-md duration-100"
          >
            {/* Header */}
            <div className="border-line mb-2 flex items-center justify-between border-b pb-2">
              <span className="text-fg text-xs font-semibold">Chọn giờ kết thúc</span>
              <span className="bg-surface-2 text-fg rounded px-2 py-0.5 font-mono text-xs font-bold">
                {currentHour}:{currentMinute}
              </span>
            </div>

            {/* 2 Columns: Giờ 24h & Phút với cuộn vòng tròn vô tận */}
            <div className="grid grid-cols-2 gap-2 text-center">
              {/* Column 1: Giờ (00 -> 23 lặp vòng tròn) */}
              <div>
                <div className="text-fg-subtle pb-1 text-[10px] font-semibold tracking-wider uppercase">
                  Giờ
                </div>
                <div
                  ref={hourListRef}
                  onScroll={handleHourScroll}
                  className="max-h-44 overflow-y-auto scroll-smooth pr-0.5 text-xs select-none"
                >
                  {SETS.map((setIdx) => (
                    <React.Fragment key={setIdx}>
                      {HOURS.map((h) => {
                        const isActive = h === currentHour;
                        return (
                          <button
                            key={`${setIdx}-${h}`}
                            type="button"
                            onClick={(e) => handleHourClick(h, e)}
                            className={`flex h-8 w-full shrink-0 items-center justify-center rounded-lg text-center text-xs transition-colors ${
                              isActive
                                ? 'bg-slate-900 font-semibold text-white shadow-2xs dark:bg-slate-100 dark:text-slate-900'
                                : 'text-fg hover:bg-surface-2'
                            }`}
                          >
                            {h}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Column 2: Phút (00 -> 59 lặp vòng tròn) */}
              <div>
                <div className="text-fg-subtle pb-1 text-[10px] font-semibold tracking-wider uppercase">
                  Phút
                </div>
                <div
                  ref={minuteListRef}
                  onScroll={handleMinuteScroll}
                  className="max-h-44 overflow-y-auto scroll-smooth pr-0.5 text-xs select-none"
                >
                  {SETS.map((setIdx) => (
                    <React.Fragment key={setIdx}>
                      {MINUTES.map((m) => {
                        const isActive = m === currentMinute;
                        return (
                          <button
                            key={`${setIdx}-${m}`}
                            type="button"
                            onClick={(e) => handleMinuteClick(m, e)}
                            className={`flex h-8 w-full shrink-0 items-center justify-center rounded-lg text-center text-xs transition-colors ${
                              isActive
                                ? 'bg-slate-900 font-semibold text-white shadow-2xs dark:bg-slate-100 dark:text-slate-900'
                                : 'text-fg hover:bg-surface-2'
                            }`}
                          >
                            {m}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer with Presets & Done button */}
            <div className="border-line mt-3 border-t pt-2">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {QUICK_PRESETS.map((p) => {
                    const isPresetActive = `${currentHour}:${currentMinute}` === p.time;
                    return (
                      <button
                        key={p.time}
                        type="button"
                        onClick={() => handlePresetClick(p.time)}
                        className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                          isPresetActive
                            ? 'border-accent bg-accent/10 text-accent font-bold'
                            : 'border-line text-fg-subtle hover:text-fg hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="bg-surface-2 text-fg flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold transition-colors hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <Check className="size-3" />
                  <span>Xong</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  },
);

TimeInput.displayName = 'TimeInput';
