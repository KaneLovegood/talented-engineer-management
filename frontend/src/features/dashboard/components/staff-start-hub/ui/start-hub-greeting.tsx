'use client';

import './start-hub-greeting.css';

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

interface StartHubGreetingProps {
  dateLabel: string;
  timeLabel: string;
  greeting: string;
  displayName: string;
}

type GreetingPhase = 'idle' | 'hopping' | 'tired' | 'fleeing' | 'away' | 'returning';

const WORD_TILTS = ['-2.2deg', '1.8deg', '-1.6deg', '2deg'] as const;
const SPAM_WINDOW_MS = 3_500;
const SPAM_CLICK_THRESHOLD = 6;
const HOP_DURATION_MS = 960;
const TIRED_DURATION_MS = 1_450;
const FLEE_DURATION_MS = 540;
const AWAY_DURATION_MS = 30_000;
const RETURN_DURATION_MS = 680;

export function StartHubGreeting({
  dateLabel,
  timeLabel,
  greeting,
  displayName,
}: StartHubGreetingProps) {
  const [phase, setPhase] = useState<GreetingPhase>('idle');
  const [hopNonce, setHopNonce] = useState(0);
  const clickTimestampsRef = useRef<number[]>([]);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearScheduledTimers = useCallback(() => {
    for (const timer of timersRef.current) {
      clearTimeout(timer);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, delayMs: number) => {
    const timer = setTimeout(fn, delayMs);
    timersRef.current.push(timer);
  }, []);

  useEffect(() => clearScheduledTimers, [clearScheduledTimers]);

  const handleGreetingClick = useCallback(() => {
    if (phase === 'tired' || phase === 'fleeing' || phase === 'away' || phase === 'returning') {
      return;
    }

    const now = Date.now();
    const recent = clickTimestampsRef.current.filter((ts) => now - ts <= SPAM_WINDOW_MS);
    recent.push(now);
    clickTimestampsRef.current = recent;

    clearScheduledTimers();

    if (recent.length >= SPAM_CLICK_THRESHOLD) {
      clickTimestampsRef.current = [];
      setPhase('tired');

      schedule(() => {
        setPhase('fleeing');
        schedule(() => {
          setPhase('away');
          schedule(() => {
            setPhase('returning');
            setHopNonce((prev) => prev + 1);
            schedule(() => {
              setPhase('idle');
            }, RETURN_DURATION_MS);
          }, AWAY_DURATION_MS);
        }, FLEE_DURATION_MS);
      }, TIRED_DURATION_MS);
      return;
    }

    setHopNonce((prev) => prev + 1);
    setPhase('hopping');
    schedule(() => {
      setPhase('idle');
    }, HOP_DURATION_MS);
  }, [clearScheduledTimers, phase, schedule]);

  const greetingWords = greeting.split(/\s+/).filter(Boolean);
  const nameDelayMs = greetingWords.length * 70;
  const isHopping = phase === 'hopping';
  const isTired = phase === 'tired';
  const isAway = phase === 'away';
  const showSparkles = isHopping || phase === 'returning';

  return (
    <header
      aria-labelledby="start-hub-heading"
      className="flex w-full max-w-[780px] flex-col items-center text-center"
    >
      {/* Live Clock Hero with Theme-Synced Flowing Gradient */}
      <time
        suppressHydrationWarning
        dateTime={timeLabel}
        className="font-heading start-hub-clock-gradient inline-block bg-clip-text pb-0.5 text-5xl leading-none font-extrabold tracking-[-0.04em] text-transparent tabular-nums select-none sm:text-6xl"
      >
        {timeLabel}
      </time>

      {/* Interactive Greeting: Hover words to hop, click for wave + sparkles, spam to tire & flee for 30s */}
      <div className="relative mt-2.5 flex w-full justify-center overflow-x-clip py-1 sm:mt-3">
        <h1
          id="start-hub-heading"
          suppressHydrationWarning
          className={cn(
            'text-fg text-xl leading-snug text-balance sm:text-2xl lg:text-3xl',
            phase === 'fleeing' && 'start-hub-group--fleeing',
            phase === 'returning' && 'start-hub-group--returning',
            isAway && 'pointer-events-none opacity-0 select-none',
          )}
        >
          <button
            type="button"
            onClick={handleGreetingClick}
            disabled={isAway || phase === 'fleeing'}
            className="focus-visible:outline-accent inline-flex cursor-pointer flex-wrap items-baseline justify-center gap-x-2 gap-y-0.5 rounded-xl bg-transparent px-2 py-0.5 text-inherit select-none focus-visible:outline-2"
          >
            <span
              key={isHopping ? `greet-${hopNonce}` : 'greet-rest'}
              className="text-fg-muted inline-flex flex-wrap items-baseline justify-center gap-x-1.5 font-[family-name:var(--font-editorial-serif),Georgia,serif] font-medium italic"
            >
              {greetingWords.map((word, idx) => {
                const isLast = idx === greetingWords.length - 1;
                const style = {
                  '--hop-delay': `${idx * 70}ms`,
                  '--hop-tilt': WORD_TILTS[idx % WORD_TILTS.length],
                } as CSSProperties;
                return (
                  <span
                    key={`${word}-${idx}`}
                    style={style}
                    className={cn(
                      'start-hub-word',
                      isHopping && 'start-hub-word--hop',
                      isTired && 'start-hub-word--tired',
                    )}
                  >
                    {isLast ? `${word},` : word}
                  </span>
                );
              })}
            </span>

            <span className="relative inline-block">
              <span
                key={isHopping ? `name-${hopNonce}` : 'name-rest'}
                style={
                  {
                    '--hop-delay': `${nameDelayMs}ms`,
                    '--hop-tilt': '1.6deg',
                  } as CSSProperties
                }
                className={cn(
                  'font-heading start-hub-word text-accent font-extrabold tracking-[-0.025em]',
                  isHopping && 'start-hub-word--hop',
                  isTired && 'start-hub-word--tired',
                )}
              >
                {displayName}
              </span>

              {showSparkles ? (
                <span key={`sp-${hopNonce}`} aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    style={
                      {
                        '--sp-delay': `${nameDelayMs}ms`,
                        '--sp-x': '10px',
                        '--sp-y': '-13px',
                      } as CSSProperties
                    }
                    className="start-hub-sparkle -top-1 -right-2 size-3.5"
                  >
                    <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
                  </svg>
                  <span
                    style={
                      {
                        '--sp-delay': `${nameDelayMs + 55}ms`,
                        '--sp-x': '-8px',
                        '--sp-y': '-14px',
                      } as CSSProperties
                    }
                    className="start-hub-sparkle start-hub-sparkle--warm top-0 left-1/4 size-1.5 rounded-full bg-current"
                  />
                  <span
                    style={
                      {
                        '--sp-delay': `${nameDelayMs + 90}ms`,
                        '--sp-x': '14px',
                        '--sp-y': '-4px',
                      } as CSSProperties
                    }
                    className="start-hub-sparkle start-hub-sparkle--bright top-1 -right-3 size-1.5 rounded-full bg-current"
                  />
                </span>
              ) : null}
            </span>
          </button>
        </h1>

        {isTired || isAway ? (
          <p
            role="status"
            aria-live="polite"
            className={cn(
              'text-fg-muted pointer-events-none text-xs font-medium italic transition-opacity duration-200 sm:text-[13px]',
              isAway
                ? 'absolute inset-0 flex items-center justify-center'
                : 'absolute inset-x-0 -top-2.5 text-center',
            )}
          >
            {isAway
              ? 'Chữ chào mệt quá chạy mất rồi... đợi 30 giây quay lại nhé.'
              : 'Thôi thôi, mệt rồi nha...'}
          </p>
        ) : null}
      </div>

      {/* Flanked Quiet Date Line */}
      <div className="text-fg-muted mt-2 inline-flex items-center justify-center gap-3 text-xs font-medium sm:text-[13px]">
        <span aria-hidden="true" className="bg-line h-px w-6 sm:w-8" />
        <span suppressHydrationWarning>{dateLabel}</span>
        <span aria-hidden="true" className="bg-line h-px w-6 sm:w-8" />
      </div>
    </header>
  );
}
