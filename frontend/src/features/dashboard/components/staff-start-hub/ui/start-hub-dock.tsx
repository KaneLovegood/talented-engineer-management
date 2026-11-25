'use client';

import { ChevronDown, Compass } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { cn } from '@/lib/utils';

import type { StartHubItem } from '../lib/start-hub-catalog';

interface StartHubDockProps {
  dockModules: StartHubItem[];
  allModules: StartHubItem[];
}

function getDesktopGridCols(count: number): string {
  if (count <= 2) {
    return 'sm:grid-cols-2';
  }
  if (count === 3) {
    return 'sm:grid-cols-3';
  }
  if (count === 4) {
    return 'sm:grid-cols-4';
  }
  if (count === 5) {
    return 'sm:grid-cols-5';
  }
  return 'sm:grid-cols-6';
}

export function StartHubDock({ dockModules, allModules }: StartHubDockProps) {
  const [expanded, setExpanded] = useState(false);

  if (dockModules.length === 0 && allModules.length === 0) {
    return null;
  }

  const dockIdSet = new Set(dockModules.map((item) => item.id));
  const extraModules = allModules.filter((item) => !dockIdSet.has(item.id));
  const hasMoreModules = extraModules.length > 0;
  const visibleModules = expanded ? [...dockModules, ...extraModules] : dockModules;

  return (
    <section
      aria-labelledby="start-hub-dock-heading"
      className="border-line/55 bg-surface-2/75 flex w-full flex-col gap-2.5 rounded-2xl border p-3.5"
    >
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2
          id="start-hub-dock-heading"
          className="text-fg-muted inline-flex items-center gap-1.5 text-xs font-bold"
        >
          <Compass aria-hidden="true" className="text-accent size-3.5 shrink-0" />
          <span>Lối tắt phân hệ</span>
        </h2>

        {hasMoreModules ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="text-accent hover:bg-accent-soft/50 focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-2"
          >
            <span>{expanded ? 'Thu gọn' : `Xem tất cả (${allModules.length})`}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn('size-3.5 transition-transform duration-150', expanded && 'rotate-180')}
            />
          </button>
        ) : null}
      </div>

      <div className={cn('grid grid-cols-3 gap-2', getDesktopGridCols(dockModules.length))}>
        {visibleModules.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              title={item.title}
              className="group border-line/50 bg-surface hover:border-accent/45 hover:bg-accent-soft/30 focus-visible:outline-accent flex flex-col items-center justify-center gap-2 rounded-xl border px-2 py-3 text-center transition-colors focus-visible:outline-2"
            >
              <span
                aria-hidden="true"
                className="bg-accent-soft/65 text-accent group-hover:bg-accent-soft grid size-9 shrink-0 place-items-center rounded-xl transition-colors"
              >
                <Icon className="size-4" />
              </span>
              <span className="text-fg group-hover:text-accent w-full truncate text-xs font-semibold transition-colors">
                {item.shortTitle ?? item.title}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
