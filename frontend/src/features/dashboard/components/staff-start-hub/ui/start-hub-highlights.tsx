'use client';

import { cn } from '@/lib/utils';

import type { HighlightTone, StartHubHighlightCard } from '../lib/start-hub-highlights';

interface StartHubHighlightsProps {
  cards: StartHubHighlightCard[];
  onSelect: (card: StartHubHighlightCard, inNewTab: boolean) => void;
  className?: string;
}

function getToneIconClass(tone: HighlightTone): string {
  if (tone === 'ok') {
    return 'text-ok';
  }
  if (tone === 'warn') {
    return 'text-warn';
  }
  if (tone === 'accent') {
    return 'text-accent';
  }
  return 'text-fg-muted';
}

export function StartHubHighlights({ cards, onSelect, className }: StartHubHighlightsProps) {
  if (cards.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Hoạt động nổi bật"
      className={cn(
        'mx-auto w-full',
        cards.length === 1 ? 'max-w-[340px]' : 'max-w-[560px]',
        className,
      )}
    >
      <div
        className={cn(
          'grid gap-2.5 sm:gap-3',
          cards.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1',
        )}
      >
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={(event) => onSelect(card, event.ctrlKey || event.metaKey)}
              className="bg-surface-2/85 hover:bg-surface-2 focus-visible:outline-accent group flex min-h-[58px] w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 active:scale-[0.99] sm:px-4 sm:py-3"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'bg-surface/75 grid size-8 shrink-0 place-items-center rounded-full',
                  getToneIconClass(card.tone),
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="text-fg group-hover:text-accent block truncate text-[13px] font-semibold transition-colors">
                  {card.title}
                </span>
                <span className="text-fg-muted mt-0.5 block truncate text-xs">{card.subtitle}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
