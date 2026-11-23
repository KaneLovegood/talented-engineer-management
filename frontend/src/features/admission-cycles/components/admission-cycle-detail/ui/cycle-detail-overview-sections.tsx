'use client';

import { AlertCircle } from 'lucide-react';

import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleDetailCriteriaField } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-criteria-field';
import { CycleDetailReviewChart } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-review-chart';
import {
  CycleDetailScheduleBadge,
  CycleDetailScheduleCard,
} from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-schedule-card';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { CycleOverviewLayout } from '@/features/admission-cycles/components/shared/cycle-overview-layout';
import { REVIEW_CYCLE_TYPE_LABELS } from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDateTime } from '@/lib/utils';

interface CycleDetailOverviewSectionsProps {
  endParts: { date: string; time: string };
  onOpenApplications?: (targetTab?: AppListTab) => void;
  programDisplayName: string;
  startParts: { date: string; time: string };
  vm: AdmissionCycleDetailVM;
}

/**
 * Detail View (`Thông tin đợt`) delegating to the Concept G Google F-pattern `CycleOverviewLayout`
 * with Donut Chart + Google Calendar paired on Band 2.
 */
export function CycleDetailOverviewSections({
  onOpenApplications,
  programDisplayName,
  vm,
}: CycleDetailOverviewSectionsProps) {
  const {
    applicationStatsQuery,
    cycle,
    hasApplicationsReadPermission,
    isDraftStartPast,
    isRosterCycle,
    primaryClass,
    program,
  } = vm;
  if (!cycle) {
    return null;
  }

  const cycleTypeLabel = REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type;
  const isSupplementary = cycle.roundNumber > 1;
  const hasEligibleYear =
    !isRosterCycle &&
    cycle.eligibleUniversityYear !== null &&
    cycle.eligibleUniversityYear !== undefined;
  const facultyLabel = program?.facultyName?.replace(/^Khoa\s+/i, '').trim() || null;
  const majorLabel = program?.majorName?.trim() || null;
  const roundLabel = `Đợt ${cycle.roundNumber}${isSupplementary ? ' · Bổ sung' : ''}`;
  const eligibleYearLabel = hasEligibleYear
    ? `Sinh viên năm ${cycle.eligibleUniversityYear}`
    : null;

  let quotaLabel: string | null = null;
  if (!isRosterCycle) {
    quotaLabel = cycle.quota ? `${cycle.quota} SV` : 'Không giới hạn';
  }
  const submissionMethodLabel = cycle.allowPaperSubmission
    ? 'Trực tuyến & bản giấy'
    : 'Chỉ trực tuyến';

  const openApps = (targetTab?: AppListTab) => {
    onOpenApplications?.(targetTab);
  };

  const showAnalytics = Boolean(
    hasApplicationsReadPermission && !applicationStatsQuery.isError && onOpenApplications,
  );

  return (
    <CycleOverviewLayout
      alertBanner={
        isDraftStartPast ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Thời gian bắt đầu dự kiến đã qua ({formatDateTime(cycle.applicationStartAt)}). Vui
              lòng cập nhật lại thời gian bắt đầu trước khi kích hoạt đợt.
            </span>
          </div>
        ) : undefined
      }
      programCardProps={{
        academicYear: cycle.academicYear || null,
        cycleTypeLabel,
        eligibleYearLabel,
        facultyLabel,
        isSupplementary,
        majorLabel,
        primaryClassHref:
          primaryClass && cycle.programId
            ? `/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`
            : null,
        primaryClassLabel: primaryClass ? primaryClass.code || primaryClass.name : null,
        programCode: program?.code ?? null,
        programHref: cycle.programId ? `/dashboard/programs/${cycle.programId}` : null,
        programName: programDisplayName,
        quotaLabel,
        roundLabel,
        submissionMethodLabel,
      }}
      scheduleBadgeSlot={<CycleDetailScheduleBadge cycle={cycle} />}
      scheduleCardSlot={<CycleDetailScheduleCard cycle={cycle} wide={!showAnalytics} />}
      analyticsSlot={
        showAnalytics ? (
          <CycleDetailReviewChart
            allowPaperSubmission={cycle.allowPaperSubmission}
            isLoading={applicationStatsQuery.isLoading}
            isRosterCycle={isRosterCycle}
            onOpenApplications={openApps}
            quota={cycle.quota}
            stats={applicationStatsQuery.data}
          />
        ) : undefined
      }
      criteriaSlot={<CycleDetailCriteriaField vm={vm} embeddedInProgramSection />}
      description={cycle.description}
    />
  );
}
