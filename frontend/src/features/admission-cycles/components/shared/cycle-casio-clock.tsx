'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  stepCasioHour,
  stepCasioMinute,
} from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import { cn } from '@/lib/utils';

const CASIO_PRESETS = ['00:00', '08:00', '12:00', '17:00', '23:59'] as const;

interface CycleCasioClockProps {
  accent: 'emerald' | 'blue';
  onChange: (nextTime: string) => void;
  value: string; // "HH:mm"
}

function splitClockParts(value: string): { hour: string; minute: string } {
  const [rawH, rawM] = value.split(':');
  const h = Number.parseInt(rawH ?? '8', 10);
  const m = Number.parseInt(rawM ?? '0', 10);
  return {
    hour: Number.isFinite(h) && h >= 0 && h <= 23 ? String(h).padStart(2, '0') : '08',
    minute: Number.isFinite(m) && m >= 0 && m <= 59 ? String(m).padStart(2, '0') : '00',
  };
}

/**
 * Minimalist Material 3 Casio-inspired 24-hour digital clock:
 * oversized crisp monospace digits (`HH : MM`), tactile ▲/▼ steppers,
 * direct 2-digit keyboard editing, and watch-style quick preset pills.
 */
export function CycleCasioClock({ accent, onChange, value }: CycleCasioClockProps) {
  const { hour, minute } = splitClockParts(value);
  const [hourDraft, setHourDraft] = useState(hour);
  const [minuteDraft, setMinuteDraft] = useState(minute);

  useEffect(() => {
    setHourDraft(hour);
  }, [hour]);

  useEffect(() => {
    setMinuteDraft(minute);
  }, [minute]);

  const isEmerald = accent === 'emerald';
  const digitColor = isEmerald
    ? 'text-emerald-700 dark:text-emerald-400'
    : 'text-drive-blue dark:text-blue-300';
  const focusRing = isEmerald
    ? 'focus:border-emerald-500 focus:ring-emerald-500/20'
    : 'focus:border-drive-blue focus:ring-drive-blue/20';
  const activePresetClass = isEmerald
    ? 'bg-emerald-600 text-white shadow-2xs dark:bg-emerald-500'
    : 'bg-drive-blue text-white shadow-2xs';

  const commitHourDraft = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '').slice(0, 2);
    setHourDraft(cleaned);
    if (cleaned.length === 2) {
      const parsed = Number.parseInt(cleaned, 10);
      if (parsed >= 0 && parsed <= 23) {
        onChange(`${String(parsed).padStart(2, '0')}:${minute}`);
      }
    }
  };

  const finalizeHourDraft = () => {
    const parsed = Number.parseInt(hourDraft, 10);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 23) {
      const padded = String(parsed).padStart(2, '0');
      setHourDraft(padded);
      onChange(`${padded}:${minute}`);
    } else {
      setHourDraft(hour);
    }
  };

  const commitMinuteDraft = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '').slice(0, 2);
    setMinuteDraft(cleaned);
    if (cleaned.length === 2) {
      const parsed = Number.parseInt(cleaned, 10);
      if (parsed >= 0 && parsed <= 59) {
        onChange(`${hour}:${String(parsed).padStart(2, '0')}`);
      }
    }
  };

  const finalizeMinuteDraft = () => {
    const parsed = Number.parseInt(minuteDraft, 10);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 59) {
      const padded = String(parsed).padStart(2, '0');
      setMinuteDraft(padded);
      onChange(`${hour}:${padded}`);
    } else {
      setMinuteDraft(minute);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Digital Readout Screen (Casio Minimalist Material 3) */}
      <div className="bg-drive-bg rounded-2xl border border-slate-200/80 px-4 py-3 dark:border-neutral-700/80 dark:bg-neutral-800/80">
        <div className="flex items-center justify-center gap-2.5">
          {/* Hour Column */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              aria-label="Tăng giờ"
              onClick={() => onChange(stepCasioHour(`${hour}:${minute}`, 1))}
              className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
            >
              <ChevronUp className="size-4" />
            </button>
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              aria-label="Giờ (00 đến 23)"
              value={hourDraft}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onChange={(e) => commitHourDraft(e.target.value)}
              onBlur={finalizeHourDraft}
              className={cn(
                'h-12 w-16 rounded-xl border border-slate-200/80 bg-white text-center font-mono text-3xl font-bold tracking-[0.08em] tabular-nums shadow-2xs transition outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-900',
                digitColor,
                focusRing,
              )}
            />
            <button
              type="button"
              aria-label="Giảm giờ"
              onClick={() => onChange(stepCasioHour(`${hour}:${minute}`, -1))}
              className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
            >
              <ChevronDown className="size-4" />
            </button>
            <span className="mt-0.5 text-[9.5px] font-bold tracking-widest text-slate-400 uppercase dark:text-neutral-500">
              Giờ
            </span>
          </div>

          {/* Digital Colon Separator */}
          <span
            aria-hidden="true"
            className={cn(
              'pb-4 font-mono text-3xl font-bold select-none motion-safe:animate-pulse',
              digitColor,
            )}
          >
            :
          </span>

          {/* Minute Column */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              aria-label="Tăng 5 phút"
              onClick={() => onChange(stepCasioMinute(`${hour}:${minute}`, 5))}
              className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
            >
              <ChevronUp className="size-4" />
            </button>
            <input
              type="text"
              inputMode="numeric"
              maxLength={2}
              aria-label="Phút (00 đến 59)"
              value={minuteDraft}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onChange={(e) => commitMinuteDraft(e.target.value)}
              onBlur={finalizeMinuteDraft}
              className={cn(
                'h-12 w-16 rounded-xl border border-slate-200/80 bg-white text-center font-mono text-3xl font-bold tracking-[0.08em] tabular-nums shadow-2xs transition outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-900',
                digitColor,
                focusRing,
              )}
            />
            <button
              type="button"
              aria-label="Giảm 5 phút"
              onClick={() => onChange(stepCasioMinute(`${hour}:${minute}`, -5))}
              className="grid size-7 cursor-pointer place-items-center rounded-full text-slate-500 transition-colors hover:bg-white hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-neutral-100"
            >
              <ChevronDown className="size-4" />
            </button>
            <span className="mt-0.5 text-[9.5px] font-bold tracking-widest text-slate-400 uppercase dark:text-neutral-500">
              Phút
            </span>
          </div>
        </div>
      </div>

      {/* Casio Quick Preset Row */}
      <div className="grid grid-cols-5 gap-1">
        {CASIO_PRESETS.map((preset) => {
          const isActive = `${hour}:${minute}` === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChange(preset)}
              className={cn(
                'cursor-pointer rounded-full py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors',
                isActive
                  ? activePresetClass
                  : 'bg-drive-bg text-slate-600 hover:bg-slate-200/80 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700',
              )}
            >
              {preset}
            </button>
          );
        })}
      </div>
    </div>
  );
}
