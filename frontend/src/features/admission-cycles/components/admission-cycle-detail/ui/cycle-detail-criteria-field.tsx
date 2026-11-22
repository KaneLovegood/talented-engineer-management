'use client';

import { ClipboardList, ExternalLink } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { getScopeLabel } from '@/features/admission-cycles/components/admission-cycle-create/lib/cycle-create-utils';
import { CycleCriteriaRadioTable } from '@/features/admission-cycles/components/shared/cycle-criteria-radio-table';
import { cn } from '@/lib/utils';

import type { AdmissionCycleDetailVM } from '../hooks/use-admission-cycle-detail';

interface CycleDetailCriteriaFieldProps {
  vm: AdmissionCycleDetailVM;
  embeddedInProgramSection?: boolean;
}

/** Displays or edits the scoring criteria version attached to an admission cycle. */
export function CycleDetailCriteriaField({
  vm,
  embeddedInProgramSection = false,
}: CycleDetailCriteriaFieldProps) {
  const {
    activeCriteriaVersion,
    criteriaSearch,
    cycle,
    filteredVersions,
    isEditing,
    replacementReason,
    scoringRuleSetVersionId,
    selectableScoringVersions,
    setCriteriaSearch,
    setReplacementReason,
    setScoringRuleSetVersionId,
  } = vm;

  if (!cycle) {
    return null;
  }

  const scoringHref =
    cycle.scoringRuleSetId || activeCriteriaVersion?.scoringRuleSetId
      ? `/dashboard/scoring?ruleSetId=${cycle.scoringRuleSetId || activeCriteriaVersion?.scoringRuleSetId}${
          cycle.scoringRuleSetVersionId || activeCriteriaVersion?.id
            ? `&versionId=${cycle.scoringRuleSetVersionId || activeCriteriaVersion?.id}`
            : ''
        }`
      : '/dashboard/scoring';

  const scopeText = activeCriteriaVersion?.publicationScope
    ? getScopeLabel(activeCriteriaVersion.publicationScope)
    : null;

  return (
    <div>
      {!embeddedInProgramSection && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
            Bộ tiêu chí áp dụng
          </p>
          {isEditing && cycle.status === 'DRAFT' && (
            <Link
              href={scoringHref}
              className="text-drive-blue inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            >
              <span>Đi đến</span>
              <ExternalLink className="size-3" />
            </Link>
          )}
        </div>
      )}

      {!isEditing || cycle.status !== 'DRAFT' ? (
        <div
          className={cn(
            'flex flex-col gap-3 rounded-xl sm:flex-row sm:items-center sm:justify-between sm:gap-4',
            embeddedInProgramSection
              ? 'bg-drive-card/75 border border-slate-200/70 p-3.5 sm:px-4 dark:border-neutral-800 dark:bg-neutral-800/60'
              : 'bg-drive-card mt-1 rounded-2xl p-3 sm:px-4 dark:bg-neutral-800/80',
          )}
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-neutral-100">
              {cycle.scoringRuleSetName ?? activeCriteriaVersion?.name ?? 'Bộ tiêu chí xét tuyển'}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              Phiên bản v
              {cycle.scoringRuleSetVersionNumber ?? activeCriteriaVersion?.versionNumber ?? 1} ·{' '}
              {cycle.criterionCount ?? activeCriteriaVersion?.criterionCount ?? '—'} tiêu chí
              {scopeText ? ` · ${scopeText}` : ''}
            </p>
          </div>

          <Link
            href={scoringHref}
            className={cn(
              buttonVariants({
                variant: embeddedInProgramSection ? 'drive-tonal' : 'link',
                shape: 'pill',
              }),
              embeddedInProgramSection
                ? 'min-h-8 self-start px-3 text-xs font-semibold sm:self-center'
                : 'self-start px-2.5 text-xs font-semibold sm:self-center sm:text-sm',
            )}
          >
            <span>Xem</span>
            <ExternalLink className="size-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {selectableScoringVersions.length === 0 ? (
            <EmptyState
              variant="dashed"
              size="sm"
              icon={<ClipboardList />}
              title="Chưa có bộ tiêu chí phù hợp với cấu hình của bạn"
              description="Chưa tìm thấy phiên bản bộ tiêu chí đã công bố phù hợp với đợt này."
              className="w-full"
            />
          ) : (
            <CycleCriteriaRadioTable
              criteriaSearch={criteriaSearch}
              onCriteriaSearchChange={setCriteriaSearch}
              onSelectVersion={setScoringRuleSetVersionId}
              selectedVersionId={scoringRuleSetVersionId}
              totalCount={selectableScoringVersions.length}
              versions={filteredVersions}
            />
          )}

          {scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId && (
            <div className="space-y-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/40">
              <label
                htmlFor="replacement-reason"
                className="block text-xs font-bold text-amber-900 dark:text-amber-200"
              >
                Lý do thay đổi bộ tiêu chí <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="replacement-reason"
                value={replacementReason}
                onChange={(e) => setReplacementReason(e.target.value)}
                rows={2}
                placeholder="Nhập lý do thay đổi phiên bản tiêu chí..."
                className="focus:border-drive-blue focus:ring-drive-blue/15 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:ring-2 sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
