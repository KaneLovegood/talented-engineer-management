'use client';

import type { CycleDetailStage } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-cycle-detail-stage';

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
      className="hidden flex-col items-center gap-1.5 rounded-full px-1 py-1.5 transition-colors hover:bg-slate-100/80 lg:absolute lg:top-1/2 lg:right-2 lg:z-20 lg:flex lg:-translate-y-1/2 dark:hover:bg-neutral-800/70"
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
