'use client';

import { ArrowUpRight, GraduationCap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';

import type { ProgramsViewModel } from '../hooks/use-programs-view';
import { formatCohortLabel, getProgramStatusMeta } from '../lib/programs-view-constants';
import { ProgramsActionMenu } from './programs-action-menu';

interface ProgramsGridModeProps {
  vm: ProgramsViewModel;
}

export function ProgramsGridMode({ vm }: { vm: ProgramsViewModel }) {
  const router = useRouter();
  const { programs, viewMode } = vm;

  return (
    <div
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      {programs.map((program) => {
        const isActive = program.status === 'ACTIVE';
        const cohortLabel = formatCohortLabel(program.entryCohortCode);
        const statusMeta = getProgramStatusMeta(program.status);
        const detailHref = `/dashboard/programs/${program.id}`;

        return (
          <div
            key={program.id}
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (
                target.closest('button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a')
              ) {
                return;
              }
              router.push(detailHref);
            }}
            className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/60 bg-white p-4.5 shadow-2xs transition-all duration-200 hover:border-slate-300/80 hover:bg-slate-50/70 hover:shadow-xs"
          >
            <div>
              {/* Header Thẻ: Icon + Code + 3-dots */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="text-drive-blue flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 shadow-2xs">
                    <GraduationCap className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="inline-block truncate rounded border border-slate-200/60 bg-slate-100/90 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                      {program.code}
                    </span>
                    <p className="mt-1 truncate text-xs font-medium text-slate-500">
                      {program.majorName}
                    </p>
                  </div>
                </div>

                <div className="-mt-1 -mr-1 shrink-0">
                  <ProgramsActionMenu isActive={isActive} program={program} vm={vm} />
                </div>
              </div>

              {/* Tiêu đề & mô tả */}
              <div className="mt-3">
                <h3 className="group-hover:text-drive-blue line-clamp-2 text-sm font-bold text-slate-900 transition-colors">
                  {program.name}
                </h3>
                {program.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{program.description}</p>
                )}
              </div>

              {/* Thông tin khóa & trạng thái */}
              <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                <span className="font-semibold text-slate-700">
                  {cohortLabel} {program.entryYear ? `• ${program.entryYear}` : ''}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                >
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>
            </div>

            {/* Chân thẻ: Xem chi tiết */}
            <Link
              href={detailHref}
              onClick={(e) => e.stopPropagation()}
              className="text-drive-blue mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs font-semibold"
            >
              <span className="group-hover:underline">Xem chi tiết</span>
              <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        );
      })}
    </div>
  );
}
