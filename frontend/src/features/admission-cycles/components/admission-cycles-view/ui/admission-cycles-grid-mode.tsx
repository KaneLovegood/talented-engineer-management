'use client';

import { Calendar, CalendarDays, Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';

import { clearCycleApplicationsReturnState } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { REVIEW_CYCLE_TYPE_LABELS } from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDateTime } from '@/lib/utils';

import type { AdmissionCyclesViewModel } from '../hooks/use-admission-cycles-view';
import { formatCohortLabel, getCycleStatusMeta } from '../lib/admission-cycles-view-constants';
import { AdmissionCyclesActionMenu } from './admission-cycles-action-menu';

interface AdmissionCyclesGridModeProps {
  vm: AdmissionCyclesViewModel;
}

export function AdmissionCyclesGridMode({ vm }: AdmissionCyclesGridModeProps) {
  const router = useRouter();
  const { cycles, programMap, viewMode } = vm;

  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-2 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {cycles.map((cycle) => {
          const program = programMap.get(cycle.programId);
          const statusMeta = getCycleStatusMeta(cycle.status, cycle.intakePaused);
          const cohortLabel = formatCohortLabel(program?.entryCohortCode);
          const detailHref = `/dashboard/admission-cycles/${cycle.id}`;
          const isSupplementary = cycle.roundNumber > 1;

          return (
            <div
              key={cycle.id}
              tabIndex={0}
              role="button"
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                clearCycleApplicationsReturnState(cycle.id);
                router.push(detailHref);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const target = e.target as HTMLElement;
                  if (
                    target.closest(
                      'button, [role="button"], [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                    )
                  ) {
                    return;
                  }
                  clearCycleApplicationsReturnState(cycle.id);
                  router.push(detailHref);
                }
              }}
              className="group bg-drive-card hover:bg-drive-card-hover flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 select-none hover:shadow-xs dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
            >
              <div>
                {/* Header thẻ: Icon + Mã chương trình & Khóa + Menu 3 chấm chuẩn Google Drive */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <CalendarDays className="size-5" />
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-xs font-semibold text-slate-700 dark:text-neutral-300">
                        {program?.code ?? '—'}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        {cohortLabel}
                      </span>
                    </div>
                  </div>

                  <div className="-mr-1 shrink-0">
                    <AdmissionCyclesActionMenu cycle={cycle} vm={vm} />
                  </div>
                </div>

                {/* Tên đợt xét tuyển */}
                <div className="mt-3">
                  <h3
                    title={cycle.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {cycle.name}
                  </h3>
                </div>

                {/* Thông tin phụ: Loại đợt & Hạn nộp */}
                <div className="mt-2.5 space-y-1 text-xs text-slate-500 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="size-3.5 shrink-0 opacity-70" />
                    <span className="truncate">
                      {REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type} • Đợt {cycle.roundNumber}{' '}
                      {isSupplementary ? '(Bổ sung)' : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="size-3.5 shrink-0 opacity-70" />
                    <span className="truncate">Hạn: {formatDateTime(cycle.applicationEndAt)}</span>
                  </div>
                </div>
              </div>

              {/* Chân thẻ chuẩn Google Drive: Chấm trạng thái tinh gọn */}
              <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/60 pt-2.5 text-xs dark:border-neutral-700/60">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-neutral-300">
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
                {cycle.academicYear && (
                  <span className="text-[11px] text-slate-400 dark:text-neutral-500">
                    {cycle.academicYear}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
