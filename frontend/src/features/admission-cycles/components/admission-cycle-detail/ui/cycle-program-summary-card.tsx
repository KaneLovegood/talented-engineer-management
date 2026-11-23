'use client';

import { ExternalLink, Info } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { CopyButton } from '@/components/ui/copy-button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface CycleProgramSummaryCardProps {
  academicYear?: string | null;
  cycleTypeLabel?: string | null;
  eligibleYearLabel?: string | null;
  facultyLabel?: string | null;
  headerActionSlot?: ReactNode;
  isSupplementary?: boolean;
  majorLabel?: string | null;
  primaryClassHref?: string | null;
  primaryClassLabel?: string | null;
  programCode?: string | null;
  programHref?: string | null;
  programName: string;
  quotaLabel?: string | null;
  roundLabel?: string | null;
  submissionMethodLabel?: string | null;
}

/**
 * Band-1 split 5/7 tonal layout:
 * - Left (5 cols): Program identity, code chip with hover/focus Khoa & Ngành tooltip, and KSTN class link.
 * - Right (7 cols): Structured 2x2 cycle configuration grid with zero middot chains.
 */
export function CycleProgramSummaryCard({
  academicYear,
  cycleTypeLabel,
  eligibleYearLabel,
  facultyLabel,
  headerActionSlot,
  isSupplementary = false,
  majorLabel,
  primaryClassHref,
  primaryClassLabel,
  programCode,
  programHref,
  programName,
  quotaLabel,
  roundLabel,
  submissionMethodLabel,
}: CycleProgramSummaryCardProps) {
  const programMetaTooltip =
    facultyLabel || majorLabel ? (
      <div className="space-y-0.5 py-0.5">
        {facultyLabel && (
          <div className="flex items-baseline gap-1.5">
            <span className="text-slate-400">Khoa:</span>
            <span className="font-medium text-white">{facultyLabel}</span>
          </div>
        )}
        {majorLabel && (
          <div className="flex items-baseline gap-1.5">
            <span className="text-slate-400">Ngành:</span>
            <span className="font-medium text-white">{majorLabel}</span>
          </div>
        )}
      </div>
    ) : null;

  const programTitleNode = programHref ? (
    <Link
      href={programHref}
      className="text-drive-blue hover:text-drive-blue-hover inline-flex items-center gap-1.5 text-base font-semibold tracking-tight transition-colors hover:underline sm:text-lg dark:text-blue-300"
    >
      <span className="break-words">{programName}</span>
      <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
    </Link>
  ) : (
    <p className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-neutral-100">
      {programName}
    </p>
  );

  const isNumericQuota = Boolean(quotaLabel && /^\d/.test(quotaLabel));
  const hasCycleSpecs = Boolean(
    cycleTypeLabel ||
    roundLabel ||
    academicYear ||
    eligibleYearLabel ||
    quotaLabel ||
    submissionMethodLabel,
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
      {/* Left 5 cols: Program identity + code tooltip + KSTN class */}
      <div
        className={cn(
          'bg-drive-card/60 flex min-w-0 flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5 dark:bg-neutral-800/60',
          hasCycleSpecs ? 'lg:col-span-5' : 'lg:col-span-12',
        )}
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {!programCode && programMetaTooltip ? (
              <SimpleTooltip content={programMetaTooltip} delay={80}>
                <span className="inline-flex">{programTitleNode}</span>
              </SimpleTooltip>
            ) : (
              programTitleNode
            )}
            {headerActionSlot}
          </div>

          {programCode && (
            <div className="hover:border-drive-blue/50 inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200/90 bg-white py-0.5 pr-1 pl-2.5 text-xs font-semibold text-slate-700 tabular-nums transition-colors dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200">
              {programMetaTooltip ? (
                <SimpleTooltip content={programMetaTooltip} delay={80}>
                  <span
                    tabIndex={0}
                    className="inline-flex min-w-0 cursor-help items-center gap-1.5 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                  >
                    <Info
                      className="size-3.5 shrink-0 text-slate-400 dark:text-neutral-500"
                      aria-hidden="true"
                    />
                    <span className="truncate">{programCode}</span>
                  </span>
                </SimpleTooltip>
              ) : (
                <span className="truncate">{programCode}</span>
              )}
              <CopyButton value={programCode} label="Sao chép mã chương trình" />
            </div>
          )}
        </div>

        {primaryClassHref && primaryClassLabel && (
          <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 dark:border-neutral-700/70">
            <span className="shrink-0 text-xs text-slate-500 dark:text-neutral-400">Lớp KSTN</span>
            <Link
              href={primaryClassHref}
              className="text-drive-blue hover:text-drive-blue-hover inline-flex min-w-0 items-center gap-1 text-xs font-semibold tabular-nums hover:underline sm:text-sm dark:text-blue-300"
            >
              <span className="truncate">{primaryClassLabel}</span>
              <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      {/* Right 7 cols: Structured 2x2 Cycle configuration */}
      {hasCycleSpecs && (
        <div className="bg-drive-card/60 flex min-w-0 flex-col justify-center rounded-2xl p-4 sm:p-5 lg:col-span-7 dark:bg-neutral-800/60">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2">
            {(cycleTypeLabel || roundLabel) && (
              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Loại đợt</dt>
                <dd className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm leading-snug font-semibold text-slate-900 dark:text-neutral-100">
                  {cycleTypeLabel && <span>{cycleTypeLabel}</span>}
                  {roundLabel && (
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                        isSupplementary
                          ? 'border border-amber-200/80 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200'
                          : 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200',
                      )}
                    >
                      {roundLabel}
                    </span>
                  )}
                </dd>
              </div>
            )}

            {(academicYear || eligibleYearLabel) && (
              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">
                  {eligibleYearLabel ? 'Năm học & đối tượng' : 'Năm học'}
                </dt>
                <dd className="mt-0.5 space-y-0.5">
                  {academicYear && (
                    <div className="text-sm leading-snug font-semibold text-slate-900 tabular-nums dark:text-neutral-100">
                      {academicYear}
                    </div>
                  )}
                  {eligibleYearLabel && (
                    <div className="text-xs font-medium text-slate-500 dark:text-neutral-400">
                      {eligibleYearLabel}
                    </div>
                  )}
                </dd>
              </div>
            )}

            {quotaLabel && (
              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Chỉ tiêu</dt>
                <dd
                  className={cn(
                    'mt-0.5 leading-snug tabular-nums',
                    isNumericQuota
                      ? 'text-drive-blue text-sm font-bold sm:text-[15px] dark:text-blue-300'
                      : 'text-sm font-semibold text-slate-900 dark:text-neutral-100',
                  )}
                >
                  {quotaLabel}
                </dd>
              </div>
            )}

            {submissionMethodLabel && (
              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Hình thức nộp</dt>
                <dd className="mt-0.5 text-sm leading-snug font-semibold text-slate-900 dark:text-neutral-100">
                  {submissionMethodLabel}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
