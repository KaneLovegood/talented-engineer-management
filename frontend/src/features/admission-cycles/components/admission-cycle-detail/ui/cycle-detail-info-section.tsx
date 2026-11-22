'use client';

import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { formatProgramDisplayName } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-overview-metrics';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { formatDateTime } from '@/lib/utils';

import { CycleDetailEditForm } from './cycle-detail-edit-form';
import { CycleDetailOverviewSections } from './cycle-detail-overview-sections';

function splitDateTimeParts(isoString?: string | null): { date: string; time: string } {
  const formatted = formatDateTime(isoString);
  if (!formatted.includes(' ')) {
    return { date: formatted, time: '' };
  }
  const [time, date] = formatted.split(' ');
  return { date: date || formatted, time: time || '' };
}

interface CycleDetailInfoSectionProps {
  hideHeroHeader?: boolean;
  onOpenApplications?: (targetTab?: AppListTab) => void;
  vm: AdmissionCycleDetailVM;
}

/** Dispatches between the Google Workspace Bento overview display and the synchronized edit form. */
export function CycleDetailInfoSection({
  hideHeroHeader = false,
  onOpenApplications,
  vm,
}: CycleDetailInfoSectionProps) {
  const { cycle, isEditing, program } = vm;

  if (!cycle) {
    return null;
  }

  const programDisplayName = formatProgramDisplayName(program, cycle.programId);
  const startParts = splitDateTimeParts(cycle.applicationStartAt);
  const endParts = splitDateTimeParts(cycle.applicationEndAt);

  if (!isEditing) {
    return (
      <CycleDetailOverviewSections
        vm={vm}
        onOpenApplications={onOpenApplications}
        programDisplayName={programDisplayName}
        startParts={startParts}
        endParts={endParts}
      />
    );
  }

  return (
    <CycleDetailEditForm
      vm={vm}
      hideHeroHeader={hideHeroHeader}
      programDisplayName={programDisplayName}
      startParts={startParts}
      endParts={endParts}
    />
  );
}
