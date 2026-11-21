'use client';

import { ExternalLink, GraduationCap } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { CopyButton } from '@/components/ui/copy-button';
import { AttributeCard, IconTile } from '@/components/ui/drive-surface';

export interface CycleProgramSummaryCardProps {
  cycleScopeText: string;
  facultyLabel?: string | null;
  headerActionSlot?: ReactNode;
  majorLabel?: string | null;
  primaryClassHref?: string | null;
  primaryClassLabel?: string | null;
  programCode?: string | null;
  programHref?: string | null;
  programName: string;
  quotaLabel?: string | null;
  submissionMethodLabel?: string | null;
}

/**
 * Unified read-only Program & Cycle classification card (`md:col-span-5`)
 * shared across Detail View, Create Confirm step, and `IN_PROGRESS` Edit mode.
 */
export function CycleProgramSummaryCard({
  cycleScopeText,
  facultyLabel,
  headerActionSlot,
  majorLabel,
  primaryClassHref,
  primaryClassLabel,
  programCode,
  programHref,
  programName,
  quotaLabel,
  submissionMethodLabel,
}: CycleProgramSummaryCardProps) {
  const hasClassLink = Boolean(primaryClassHref && primaryClassLabel);
  const hasExtras = Boolean(quotaLabel || submissionMethodLabel);

  return (
    <AttributeCard className="justify-between gap-3.5 rounded-2xl border-slate-200/80 p-4 md:col-span-5 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <IconTile className="size-8.5 rounded-lg">
              <GraduationCap className="size-4" />
            </IconTile>
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
              Chương trình áp dụng
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {programCode && (
              <span className="bg-drive-card inline-flex items-center gap-1 rounded-full border border-slate-200/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
                <span>{programCode}</span>
                <CopyButton value={programCode} label="Sao chép mã chương trình" />
              </span>
            )}
            {headerActionSlot}
          </div>
        </div>

        <div>
          {programHref ? (
            <Link
              href={programHref}
              className="hover:text-drive-blue inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-slate-900 transition-colors hover:underline sm:text-xl dark:text-neutral-100"
            >
              <span className="break-words">{programName}</span>
              <ExternalLink className="text-drive-blue size-4 shrink-0" />
            </Link>
          ) : (
            <p className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100">
              {programName}
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-200/70 pt-3 text-xs dark:border-neutral-800">
        {facultyLabel && (
          <div className="min-w-0">
            <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">Khoa</dt>
            <dd className="mt-0.5 truncate font-semibold text-slate-800 dark:text-neutral-200">
              {facultyLabel}
            </dd>
          </div>
        )}

        {majorLabel && (
          <div className="min-w-0">
            <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">
              Ngành
            </dt>
            <dd className="mt-0.5 truncate font-semibold text-slate-800 dark:text-neutral-200">
              {majorLabel}
            </dd>
          </div>
        )}

        <div className={hasClassLink ? 'min-w-0' : 'col-span-2 min-w-0'}>
          <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">
            Phân loại đợt
          </dt>
          <dd className="mt-0.5 leading-snug font-semibold text-slate-700 tabular-nums dark:text-neutral-300">
            {cycleScopeText}
          </dd>
        </div>

        {hasClassLink && primaryClassHref && primaryClassLabel && (
          <div className="min-w-0">
            <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">
              Lớp KSTN
            </dt>
            <dd className="mt-0.5 truncate">
              <Link
                href={primaryClassHref}
                className="text-drive-blue hover:text-drive-blue-hover inline-flex items-center gap-1 font-semibold hover:underline"
              >
                <span className="truncate">{primaryClassLabel}</span>
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </Link>
            </dd>
          </div>
        )}

        {hasExtras && quotaLabel && (
          <div className="min-w-0">
            <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">
              Chỉ tiêu
            </dt>
            <dd className="mt-0.5 truncate font-semibold text-slate-800 tabular-nums dark:text-neutral-200">
              {quotaLabel}
            </dd>
          </div>
        )}

        {hasExtras && submissionMethodLabel && (
          <div className={quotaLabel ? 'min-w-0' : 'col-span-2 min-w-0'}>
            <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">
              Hình thức nộp
            </dt>
            <dd className="mt-0.5 truncate font-semibold text-slate-800 dark:text-neutral-200">
              {submissionMethodLabel}
            </dd>
          </div>
        )}
      </dl>
    </AttributeCard>
  );
}
