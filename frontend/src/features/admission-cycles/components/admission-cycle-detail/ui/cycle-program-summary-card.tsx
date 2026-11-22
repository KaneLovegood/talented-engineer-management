'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { CopyButton } from '@/components/ui/copy-button';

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

interface SummaryAttributeItem {
  key: string;
  label: string;
  value: ReactNode;
}

/**
 * Structured Google Admin Band-1 content:
 * Prominent program title + code chip above a clean borderless 3-column key-value grid
 * (zero middot chains, zero orphan line-wrap dots).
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
  const attributes: SummaryAttributeItem[] = [];

  if (facultyLabel) {
    attributes.push({
      key: 'faculty',
      label: 'Khoa',
      value: facultyLabel,
    });
  }

  if (majorLabel) {
    attributes.push({
      key: 'major',
      label: 'Ngành',
      value: majorLabel,
    });
  }

  if (primaryClassHref && primaryClassLabel) {
    attributes.push({
      key: 'class',
      label: 'Lớp KSTN',
      value: (
        <Link
          href={primaryClassHref}
          className="text-drive-blue hover:text-drive-blue-hover inline-flex items-center gap-1 font-medium tabular-nums hover:underline dark:text-blue-300"
        >
          <span className="truncate">{primaryClassLabel}</span>
          <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
        </Link>
      ),
    });
  }

  if (cycleScopeText) {
    attributes.push({
      key: 'scope',
      label: 'Phân loại đợt',
      value: <span className="tabular-nums">{cycleScopeText}</span>,
    });
  }

  if (quotaLabel) {
    attributes.push({
      key: 'quota',
      label: 'Chỉ tiêu',
      value: <span className="tabular-nums">{quotaLabel}</span>,
    });
  }

  if (submissionMethodLabel) {
    attributes.push({
      key: 'submission',
      label: 'Hình thức nộp',
      value: submissionMethodLabel,
    });
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-2">
        {programHref ? (
          <Link
            href={programHref}
            className="text-drive-blue hover:text-drive-blue-hover inline-flex items-center gap-1.5 text-base font-semibold tracking-tight transition-colors hover:underline sm:text-lg dark:text-blue-300"
          >
            <span className="break-words">{programName}</span>
            <ExternalLink className="size-4 shrink-0" />
          </Link>
        ) : (
          <p className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-neutral-100">
            {programName}
          </p>
        )}

        {programCode && (
          <span className="bg-drive-card inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-300">
            <span>{programCode}</span>
            <CopyButton value={programCode} label="Sao chép mã chương trình" />
          </span>
        )}

        {headerActionSlot}
      </div>

      {attributes.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          {attributes.map((item) => (
            <div key={item.key} className="min-w-0">
              <dt className="text-xs text-slate-500 dark:text-neutral-400">{item.label}</dt>
              <dd className="mt-0.5 text-sm leading-snug font-medium text-slate-900 dark:text-neutral-100">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
