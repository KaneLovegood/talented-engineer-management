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
      <div
        suppressHydrationWarning
        className="text-fg-muted inline-flex flex-wrap items-center justify-center gap-2 text-xs font-medium"
      >
        <span>{dateLabel}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{timeLabel}</span>
      </div>

      <h1
        id="start-hub-heading"
        suppressHydrationWarning
        className="text-fg mt-2 text-2xl font-bold tracking-tight sm:text-[28px] sm:leading-tight"
      >
        {greeting}, {displayName}
      </h1>

      {activeCyclesSummary ? (
        <Link
          href={activeCyclesSummary.href}
          className="bg-ok-soft text-ok hover:bg-ok-soft/80 focus-visible:outline-accent mt-2.5 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2"
        >
          <span
            aria-hidden="true"
            className="bg-ok ring-ok/20 size-1.5 shrink-0 rounded-full ring-4"
          />
          <span>{activeCyclesSummary.label}</span>
        </Link>
      ) : null}
    </header>
  );
}
