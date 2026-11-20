'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';

import { CopyButton } from '@/components/ui/copy-button';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleDetailCriteriaField } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-criteria-field';
import { REVIEW_CYCLE_TYPE_LABELS } from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDateTime } from '@/lib/utils';

interface CycleDetailOverviewSectionsProps {
  vm: AdmissionCycleDetailVM;
  programDisplayName: string;
  startParts: { date: string; time: string };
  endParts: { date: string; time: string };
}

/**
 * Borderless vertical sections on a balanced 2-column grid matching the Google Workspace M3 aesthetic:
 * 1) Thời gian nhận hồ sơ, 2) Tiếp nhận & Chỉ tiêu, 3) Chương trình & Bộ tiêu chí áp dụng, 4) Mô tả.
 */
export function CycleDetailOverviewSections({
  vm,
  programDisplayName,
  startParts,
  endParts,
}: CycleDetailOverviewSectionsProps) {
  const { cycle, isRosterCycle, program } = vm;
  if (!cycle) {
    return null;
  }

  const submissionMethodTitle = cycle.allowPaperSubmission
    ? 'Trực tuyến & bản giấy'
    : 'Chỉ trực tuyến';
  const submissionMethodNote = cycle.allowPaperSubmission
    ? 'Nộp trực tuyến hoặc tại Văn phòng Khoa'
    : 'Tiếp nhận trực tuyến qua hệ thống';
  const quotaText = cycle.quota ? `${cycle.quota} sinh viên` : 'Không giới hạn chỉ tiêu';
  const hasEligibleYear =
    cycle.eligibleUniversityYear !== null && cycle.eligibleUniversityYear !== undefined;
  const trimmedDescription = cycle.description?.trim() ?? '';
  const isSupplementary = cycle.roundNumber > 1;

  return (
    <div className="divide-y divide-slate-200/70 dark:divide-neutral-800">
      {/* Band 1: Thời gian nhận hồ sơ */}
      <section className="pb-6" aria-label="Thời gian nhận hồ sơ">
        <h2 className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
          Thời gian nhận hồ sơ
        </h2>

        <div className="mt-3 grid grid-cols-1 gap-4 tabular-nums sm:grid-cols-2 sm:gap-x-12">
          <div>
            <p className="text-xs text-slate-400 dark:text-neutral-500">Mở nhận</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100">
                {startParts.date}
              </span>
              {startParts.time && (
                <span className="text-sm font-medium text-slate-500 dark:text-neutral-400">
                  {startParts.time}
                </span>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs text-slate-400 dark:text-neutral-500">Đóng nhận</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-neutral-100">
                {endParts.date}
              </span>
              {endParts.time && (
                <span className="text-sm font-medium text-slate-500 dark:text-neutral-400">
                  {endParts.time}
                </span>
              )}
            </div>
          </div>
        </div>

        {cycle.status === 'ENDED' && (
          <p className="mt-2.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
            Đóng lúc {formatDateTime(cycle.endedAt ?? cycle.applicationEndAt)}
            {cycle.endReason &&
              ` · ${cycle.endReason === 'DEADLINE' ? 'Hết hạn nhận hồ sơ' : 'Kết thúc thủ công'}`}
          </p>
        )}
      </section>

      {/* Band 2: Tiếp nhận & Chỉ tiêu */}
      <section className="py-6" aria-label="Tiếp nhận và chỉ tiêu">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-x-12">
          <div>
            <p className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
              Hình thức nộp
            </p>
            <p className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
              {submissionMethodTitle}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              {submissionMethodNote}
            </p>
          </div>

          {!isRosterCycle ? (
            <div>
              <p className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
                Chỉ tiêu tuyển sinh
              </p>
              <p className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                {quotaText}
              </p>
              {hasEligibleYear && (
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                  Đối tượng xét tuyển: Năm {cycle.eligibleUniversityYear}
                </p>
              )}
            </div>
          ) : (
            <div>
              <p className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
                Loại đợt xét duyệt
              </p>
              <p className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                {REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                Đợt {cycle.roundNumber}
                {isSupplementary ? ' (Bổ sung)' : ''}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Band 3: Chương trình & Bộ tiêu chí áp dụng */}
      <section className="py-6" aria-label="Chương trình và bộ tiêu chí áp dụng">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-x-12">
          <div>
            <p className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
              Chương trình áp dụng
            </p>
            {cycle.programId ? (
              <Link
                href={`/dashboard/programs/${cycle.programId}`}
                className="hover:text-drive-blue mt-1.5 inline-flex items-center gap-1.5 text-base font-bold text-slate-900 transition-colors hover:underline sm:text-lg dark:text-neutral-100"
              >
                <span>{programDisplayName}</span>
                <ExternalLink className="size-4 shrink-0 text-slate-400" />
              </Link>
            ) : (
              <p className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                {programDisplayName}
              </p>
            )}
          </div>

          {program?.code && (
            <div>
              <p className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
                Mã chương trình
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <span className="font-mono text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                  {program.code}
                </span>
                <CopyButton value={program.code} label="Sao chép mã chương trình" />
              </div>
            </div>
          )}
        </div>

        <div className="mt-6">
          <p className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
            Bộ tiêu chí áp dụng
          </p>
          <div className="mt-2.5">
            <CycleDetailCriteriaField vm={vm} embeddedInProgramSection />
          </div>
        </div>
      </section>

      {/* Band 4: Mô tả */}
      <section className="pt-6" aria-label="Mô tả">
        <h2 className="text-xs font-medium text-slate-500 sm:text-sm dark:text-neutral-400">
          Mô tả
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-neutral-300">
          {trimmedDescription ? (
            cycle.description
          ) : (
            <span className="text-slate-400 italic dark:text-neutral-500">
              Chưa có mô tả cho đợt xét duyệt này.
            </span>
          )}
        </p>
      </section>
    </div>
  );
}
