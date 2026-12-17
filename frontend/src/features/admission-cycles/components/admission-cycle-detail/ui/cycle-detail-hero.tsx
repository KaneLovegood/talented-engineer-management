'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleStatusSelector } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-status-selector';

interface CycleDetailHeroProps {
  bannerOnly?: boolean;
  vm: AdmissionCycleDetailVM;
}

/**
 * Shared cycle title and status control anchored above the detail tabs so the cycle header
 * remains stationary across Overview and Applications without repeating card metadata.
 */
export function CycleDetailHero({ bannerOnly = false, vm }: CycleDetailHeroProps) {
  const { cycle } = vm;
  if (!cycle) {
    return null;
  }

  if (bannerOnly && !cycle.pausedForRuleSetEditVersionId) {
    return null;
  }

  return (
    <div className="space-y-3">
      {!bannerOnly && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <h1 className="min-w-0 flex-1 text-xl font-bold tracking-tight break-words text-slate-900 sm:text-2xl dark:text-neutral-100">
            {cycle.name}
          </h1>

          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
            <CycleStatusSelector vm={vm} />
          </div>
        </div>
      )}

      {cycle.pausedForRuleSetEditVersionId ? (
        <DismissibleNotice
          role="status"
          dismissKey={cycle.pausedForRuleSetEditVersionId}
          className="flex flex-col gap-2 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:text-sm dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <span>
              Bộ tiêu chí{' '}
              <strong>
                {cycle.scoringRuleSetName ?? 'của đợt'}
                {cycle.scoringRuleSetVersionNumber
                  ? ` (v${cycle.scoringRuleSetVersionNumber})`
                  : ''}
              </strong>{' '}
              hiện đang được chỉnh sửa. Đợt tạm ngưng và chỉ có thể mở lại sau khi hoàn tất cập nhật
              tiêu chí.
            </span>
          </div>
          <Link
            href={
              cycle.scoringRuleSetId
                ? `/dashboard/scoring-criteria?ruleSetId=${cycle.scoringRuleSetId}&versionId=${cycle.pausedForRuleSetEditVersionId}`
                : `/dashboard/scoring-criteria?versionId=${cycle.pausedForRuleSetEditVersionId}`
            }
            className="shrink-0 font-semibold text-amber-800 underline underline-offset-4 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-100"
          >
            Xem bộ tiêu chí
          </Link>
        </DismissibleNotice>
      ) : null}
    </div>
  );
}
