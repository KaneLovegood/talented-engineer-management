'use client';

import Link from 'next/link';

import type { ActiveCyclesSummary } from '../lib/start-hub-catalog';

interface StartHubGreetingProps {
  dateLabel: string;
  timeLabel: string;
  greeting: string;
  displayName: string;
  activeCyclesSummary: ActiveCyclesSummary | null;
}

export function StartHubGreeting({
  dateLabel,
  timeLabel,
  greeting,
  displayName,
  activeCyclesSummary,
}: StartHubGreetingProps) {
  return (
    <header aria-labelledby="start-hub-heading" className="flex flex-col items-center text-center">
      <h1
        id="start-hub-heading"
        suppressHydrationWarning
        className="font-heading text-fg text-[26px] leading-tight font-semibold tracking-[-0.025em] text-balance sm:text-[31px]"
      >
        {greeting}, {displayName}
      </h1>

      <div className="text-fg-muted mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs">
        <span suppressHydrationWarning className="tabular-nums">
          {dateLabel} · {timeLabel}
        </span>

        {activeCyclesSummary ? (
          <>
            <span aria-hidden="true" className="text-fg-subtle/60">
              ·
            </span>
            <Link
              href={activeCyclesSummary.href}
              className="text-ok focus-visible:outline-accent inline-flex items-center gap-1.5 rounded-full py-0.5 font-medium hover:underline focus-visible:outline-2"
            >
              <span aria-hidden="true" className="bg-ok size-1.5 shrink-0 rounded-full" />
              <span>{activeCyclesSummary.label}</span>
            </Link>
          </>
        ) : null}
      </div>
    </header>
  );
}
