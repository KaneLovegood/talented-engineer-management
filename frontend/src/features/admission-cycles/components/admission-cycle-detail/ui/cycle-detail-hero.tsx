'use client';

import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleStatusSelector } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-status-selector';
import { REVIEW_CYCLE_TYPE_LABELS } from '@/features/admission-cycles/types/admission-cycle.types';

interface CycleDetailHeroProps {
  vm: AdmissionCycleDetailVM;
}

/**
 * Shared cycle title, metadata subtitle, and status control anchored above the detail tabs
 * so the cycle header remains stationary when switching between Overview and Applications.
 */
export function CycleDetailHero({ vm }: CycleDetailHeroProps) {
  const { cycle, isRosterCycle } = vm;
  if (!cycle) {
    return null;
  }

  const isSupplementary = cycle.roundNumber > 1;
  const metaParts: string[] = [];
  if (cycle.academicYear) {
    metaParts.push(cycle.academicYear);
  }
  metaParts.push(`Đợt ${cycle.roundNumber}${isSupplementary ? ' (Bổ sung)' : ''}`);
  metaParts.push(REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type);
  if (
    !isRosterCycle &&
    cycle.eligibleUniversityYear !== null &&
    cycle.eligibleUniversityYear !== undefined
  ) {
    metaParts.push(`Năm ${cycle.eligibleUniversityYear}`);
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-bold tracking-tight break-words text-slate-900 sm:text-2xl dark:text-neutral-100">
          {cycle.name}
        </h1>
        <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
          {metaParts.join(' · ')}
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 self-start pt-0.5">
        <CycleStatusSelector vm={vm} />
      </div>
    </div>
  );
}
