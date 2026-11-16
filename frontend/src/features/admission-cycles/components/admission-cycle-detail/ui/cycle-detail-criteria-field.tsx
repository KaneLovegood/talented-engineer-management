'use client';

import { BookOpenCheck, CheckCircle2, ExternalLink, Search } from 'lucide-react';
import Link from 'next/link';

import { IconTile } from '@/components/ui/drive-surface';
import { cn } from '@/lib/utils';

import type { AdmissionCycleDetailVM } from '../hooks/use-admission-cycle-detail';

interface CycleDetailCriteriaFieldProps {
  vm: AdmissionCycleDetailVM;
}

/** Displays or edits the scoring criteria version attached to an admission cycle. */
export function CycleDetailCriteriaField({ vm }: CycleDetailCriteriaFieldProps) {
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

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
          Bộ tiêu chí áp dụng
        </p>
        <Link
          href={scoringHref}
          className="text-drive-blue inline-flex items-center gap-1 text-xs font-semibold hover:underline"
        >
          <span>Quản lý bộ tiêu chí</span>
          <ExternalLink className="size-3" />
        </Link>
      </div>

      {!isEditing || cycle.status !== 'DRAFT' ? (
        <div className="mt-1.5 rounded-xl border border-slate-200/70 bg-white p-3.5 shadow-2xs dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-start gap-3">
            <IconTile>
              <BookOpenCheck className="size-4.5" />
            </IconTile>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-neutral-100">
                {cycle.scoringRuleSetName || activeCriteriaVersion?.name || 'Bộ tiêu chí xét tuyển'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Phiên bản v
                {cycle.scoringRuleSetVersionNumber ?? activeCriteriaVersion?.versionNumber ?? 1} ·{' '}
                {cycle.criterionCount ?? activeCriteriaVersion?.criterionCount ?? '—'} tiêu chí
                {activeCriteriaVersion?.publicationScope && (
                  <>
                    {' '}
                    ·{' '}
                    {activeCriteriaVersion.publicationScope === 'SECTOR'
                      ? 'Nội bộ ngành'
                      : activeCriteriaVersion.publicationScope === 'DEPARTMENT'
                        ? 'Khoa / Viện'
                        : 'Toàn trường'}
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-1.5 space-y-2">
          {selectableScoringVersions.length > 2 && (
            <div className="relative">
              <Search className="absolute top-2.5 left-3 size-3.5 text-slate-400" />
              <input
                type="text"
                value={criteriaSearch}
                onChange={(e) => setCriteriaSearch(e.target.value)}
                placeholder="Tìm kiếm bộ tiêu chí..."
                className="focus:border-drive-blue h-9 w-full rounded-full border border-slate-300/80 bg-white pr-3 pl-8.5 text-xs text-slate-900 outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              />
            </div>
          )}

          <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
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
                    'flex cursor-pointer items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition-colors select-none',
                    isSelected
                      ? 'border-accent bg-accent-soft/40 dark:bg-neutral-800'
                      : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-neutral-800 dark:bg-neutral-900',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {isSelected ? (
                      <CheckCircle2 className="text-accent size-4 shrink-0" />
                    ) : (
                      <span className="size-4 shrink-0 rounded-full border border-slate-300" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900 dark:text-neutral-100">
                        {version.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                        v{version.versionNumber} · {version.criterionCount} tiêu chí
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId && (
            <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5">
              <label
                htmlFor="replacement-reason"
                className="block text-[11px] font-bold text-amber-900"
              >
                Lý do thay đổi bộ tiêu chí <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="replacement-reason"
                value={replacementReason}
                onChange={(e) => setReplacementReason(e.target.value)}
                rows={2}
                placeholder="Nhập lý do thay đổi phiên bản tiêu chí..."
                className="focus:border-accent w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 outline-none"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
