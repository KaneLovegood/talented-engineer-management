'use client';

import { GraduationCap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import { getProgramStatusMeta } from '../lib/programs-view-constants';
import { ProgramsActionMenu } from './programs-action-menu';

interface ProgramsGridModeProps {
  vm: ProgramsViewModel;
}

export function ProgramsGridMode({ vm }: { vm: ProgramsViewModel }) {
  const router = useRouter();
  const { programs, viewMode } = vm;

  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {programs.map((program) => {
          const isActive = program.status === 'ACTIVE';
          const statusMeta = getProgramStatusMeta(program.status);
          const detailHref = `/dashboard/programs/${program.id}`;

          return (
            <div
              key={program.id}
              tabIndex={0}
              role="button"
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                router.push(detailHref);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const target = e.target as HTMLElement;
                  if (
                    target.closest(
                      'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                    )
                  ) {
                    return;
                  }
                  router.push(detailHref);
                }
              }}
              className="group bg-drive-card hover:bg-drive-card-hover flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 select-none hover:shadow-xs dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
            >
              <div>
                {/* Header thẻ: Icon + Mã chương trình + Menu 3 chấm chuẩn Google Drive */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <GraduationCap className="size-5" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 dark:text-neutral-400">
                      {program.code}
                    </span>
                  </div>

                  <div className="-mr-1 shrink-0">
                    <ProgramsActionMenu isActive={isActive} program={program} vm={vm} />
                  </div>
                </div>

                {/* Tên chương trình (Title) */}
                <div className="mt-3">
                  <h3
                    title={program.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {program.name}
                  </h3>
                </div>
              </div>

              {/* Chân thẻ chuẩn Google Drive: Chấm trạng thái tinh gọn */}
              <div className="mt-3.5 flex items-center text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-neutral-400">
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
