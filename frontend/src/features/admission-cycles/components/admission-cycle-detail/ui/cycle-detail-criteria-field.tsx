'use client';

import { BookOpenCheck, CheckCircle2, ExternalLink, Search } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { IconTile } from '@/components/ui/drive-surface';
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
    ? activeCriteriaVersion.publicationScope === 'SECTOR'
      ? 'Nội bộ ngành'
      : activeCriteriaVersion.publicationScope === 'DEPARTMENT'
        ? 'Khoa / Viện'
        : 'Toàn trường'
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
            'flex flex-col gap-2.5 rounded-xl sm:flex-row sm:items-center sm:justify-between sm:gap-4',
            embeddedInProgramSection
              ? 'border border-slate-200/75 bg-white p-3.5 shadow-2xs transition-colors hover:border-slate-300/80 sm:px-4.5 sm:py-3.5 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-700'
              : 'bg-drive-card mt-1 rounded-2xl p-3 sm:px-4 dark:bg-neutral-800/80',
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <IconTile
              className={cn(
                'size-9 rounded-xl',
                !embeddedInProgramSection && 'bg-white shadow-2xs dark:bg-neutral-800',
              )}
            >
              <BookOpenCheck className="size-4.5" />
            </IconTile>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
                {cycle.scoringRuleSetName || activeCriteriaVersion?.name || 'Bộ tiêu chí xét tuyển'}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                Phiên bản v
                {cycle.scoringRuleSetVersionNumber ?? activeCriteriaVersion?.versionNumber ?? 1} ·{' '}
                {cycle.criterionCount ?? activeCriteriaVersion?.criterionCount ?? '—'} tiêu chí
                {scopeText ? ` · ${scopeText}` : ''}
              </p>
            </div>
          </div>

          <Link
            href={scoringHref}
            className={cn(
              buttonVariants({
                variant: embeddedInProgramSection ? 'drive-tonal' : 'link',
                shape: 'pill',
              }),
              embeddedInProgramSection
                ? 'h-8 self-start px-3 text-xs font-semibold sm:self-center'
                : 'self-start px-2.5 text-xs font-semibold sm:self-center sm:text-sm',
            )}
          >
            <span>Đi đến</span>
            <ExternalLink className="size-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {selectableScoringVersions.length > 2 && (
            <div className="relative">
              <Search className="absolute top-2.5 left-3.5 size-4 text-slate-400" />
              <input
                type="text"
                value={criteriaSearch}
                onChange={(e) => setCriteriaSearch(e.target.value)}
                placeholder="Tìm kiếm bộ tiêu chí..."
                className="focus:border-drive-blue focus:ring-drive-blue/15 h-9.5 w-full rounded-full border border-slate-300/80 bg-white pr-4 pl-10 text-xs text-slate-900 outline-none focus:ring-2 sm:text-sm dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
              />
            </div>
          )}

          <div
            className={cn(
              'max-h-60 overflow-y-auto pr-0.5',
              filteredVersions.length > 1 ? 'grid grid-cols-1 gap-2 sm:grid-cols-2' : 'space-y-1.5',
            )}
          >
            {filteredVersions.map((version) => {
              const isSelected = scoringRuleSetVersionId === version.id;
              return (
                <div
                  key={version.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setScoringRuleSetVersionId(version.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setScoringRuleSetVersionId(version.id);
                    }
                  }}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-colors select-none sm:text-sm',
                    isSelected
                      ? 'border-drive-blue bg-drive-blue-container/35 dark:border-blue-500/80 dark:bg-blue-950/40'
                      : 'border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50/70 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800/70',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {isSelected ? (
                      <CheckCircle2 className="text-drive-blue size-4 shrink-0" />
                    ) : (
                      <span className="size-4 shrink-0 rounded-full border border-slate-300 dark:border-neutral-600" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-neutral-100">
                        {version.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Phiên bản v{version.versionNumber} · {version.criterionCount} tiêu chí
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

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
