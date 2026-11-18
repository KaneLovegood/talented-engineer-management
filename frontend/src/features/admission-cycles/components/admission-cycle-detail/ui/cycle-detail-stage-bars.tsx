'use client';

import { ArrowUp } from 'lucide-react';

import type { CycleDetailStage } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-cycle-detail-stage';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';

interface CycleApplicationsTopBarProps {
  cycle: AdmissionCycle;
  onBackToOverview: () => void;
}

/** Compact header bar on the applications page to jump or swipe back up to cycle details. */
export function CycleApplicationsTopBar({ cycle, onBackToOverview }: CycleApplicationsTopBarProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <button
          type="button"
          onClick={onBackToOverview}
          title="Quay lại xem thông tin chi tiết đợt"
          className="bg-drive-card hover:bg-drive-card-hover inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200/80 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:text-slate-900 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
        >
          <ArrowUp className="size-3.5 shrink-0" />
          <span>Thông tin đợt</span>
        </button>

        <div className="hidden h-5 w-px shrink-0 bg-slate-200 sm:block dark:bg-neutral-700" />

        <h2
          className="min-w-0 truncate text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100"
          title={cycle.name}
        >
          {cycle.name}
        </h2>

        <div className="hidden shrink-0 sm:block">
          <AdmissionCycleStatusBadge status={cycle.status} intakePaused={cycle.intakePaused} />
        </div>
      </div>

      <span className="hidden text-xs text-slate-400 xl:inline dark:text-neutral-500">
        Cuộn lên ở đầu danh sách để quay lại
      </span>
    </div>
  );
}

interface CycleStagePageDotsProps {
  activeStage: CycleDetailStage;
  onSelectStage: (stage: CycleDetailStage) => void;
}

const STAGE_DOTS: Array<{ stage: CycleDetailStage; label: string }> = [
  { stage: 'overview', label: 'Thông tin chi tiết đợt' },
  { stage: 'applications', label: 'Danh sách hồ sơ xét tuyển' },
];

/** Vertical two-page indicator inspired by iPhone Control Center navigation. */
export function CycleStagePageDots({ activeStage, onSelectStage }: CycleStagePageDotsProps) {
  return (
    <nav
      aria-label="Chuyển trang thông tin và danh sách hồ sơ"
      className="hidden flex-col items-center gap-1.5 rounded-full px-1 py-1.5 transition-colors hover:bg-slate-100/80 lg:absolute lg:top-1/2 lg:right-2.5 lg:z-20 lg:flex lg:-translate-y-1/2 dark:hover:bg-neutral-800/70"
    >
      {STAGE_DOTS.map((item) => {
        const isActive = activeStage === item.stage;
        return (
          <button
            key={item.stage}
            type="button"
            onClick={() => onSelectStage(item.stage)}
            title={item.label}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            className="flex cursor-pointer items-center justify-center p-0.5 outline-none"
          >
            <span
              className={`block rounded-full transition-all duration-200 ${
                isActive
                  ? 'bg-accent h-6 w-1.5'
                  : 'size-1.5 bg-slate-300 hover:bg-slate-400 dark:bg-neutral-600 dark:hover:bg-neutral-400'
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
