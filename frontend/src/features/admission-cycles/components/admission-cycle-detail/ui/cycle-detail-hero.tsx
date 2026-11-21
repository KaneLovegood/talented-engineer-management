'use client';

import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleStatusSelector } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-status-selector';

interface CycleDetailHeroProps {
  vm: AdmissionCycleDetailVM;
}

/**
 * Shared cycle title and status control anchored above the detail tabs so the cycle header
 * remains stationary across Overview and Applications without repeating card metadata.
 */
export function CycleDetailHero({ vm }: CycleDetailHeroProps) {
  const { cycle } = vm;
  if (!cycle) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <h1 className="min-w-0 flex-1 text-xl font-bold tracking-tight break-words text-slate-900 sm:text-2xl dark:text-neutral-100">
        {cycle.name}
      </h1>

      <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
        <CycleStatusSelector vm={vm} />
      </div>
    </div>
  );
}
