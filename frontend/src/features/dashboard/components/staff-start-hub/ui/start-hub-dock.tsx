'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { cn } from '@/lib/utils';

import type { StartHubItem } from '../lib/start-hub-catalog';

interface StartHubDockProps {
  dockModules: StartHubItem[];
  allModules: StartHubItem[];
}

export function StartHubDock({ dockModules, allModules }: StartHubDockProps) {
  const [expanded, setExpanded] = useState(false);

  if (dockModules.length === 0 && allModules.length === 0) {
    return null;
  }

  const hasMoreModules = allModules.length > dockModules.length;

  return (
    <section aria-label="Lối tắt phân hệ" className="flex w-full flex-col items-center gap-2.5">
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        {dockModules.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              className="border-line/55 bg-surface-2/75 text-fg hover:border-accent/35 hover:bg-accent-soft/45 hover:text-accent focus-visible:outline-accent inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2"
            >
              <Icon className="text-accent size-3.5 shrink-0" aria-hidden="true" />
              <span>{item.shortTitle ?? item.title}</span>
            </Link>
          );
        })}
      </div>

      {hasMoreModules ? (
        <>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:outline-accent inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2"
          >
            <span>
              {expanded ? 'Thu gọn danh sách phân hệ' : `Xem toàn bộ ${allModules.length} phân hệ`}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={cn('size-3.5 transition-transform duration-150', expanded && 'rotate-180')}
            />
          </button>

          {expanded ? (
            <div className="border-line/55 bg-surface-2/75 grid w-full grid-cols-1 gap-1.5 rounded-2xl border p-3 sm:grid-cols-2 lg:grid-cols-3">
              {allModules.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="bg-surface text-fg hover:bg-accent-soft/45 hover:text-accent focus-visible:outline-accent flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-2"
                  >
                    <Icon className="text-accent size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.title}</span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
