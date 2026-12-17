'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { CopyButton } from '@/components/ui/copy-button';
import { RuleSetFormBand } from '@/features/scoring/components/scoring-criteria/setup/rule-set-form-band';
import { cn, formatDateTime } from '@/lib/utils';

interface DetailHeroProps {
  canFinishReview: boolean;
  className?: string | null;
  cohortCode?: string | null;
  cycleId: string;
  cycleName: string;
  detail: {
    lastResubmittedAt?: string | null;
    outcomeStatus?: string | null;
    resubmitCount?: number;
    status?: string | null;
  };
  doneCount: number;
  fullName: string;
  previewTotalScore: number;
  progressPill?: { className: string; label: string } | null;
  studentCode?: string | null;
  submittedCount: number;
  validTotalScore: number;
}

function getApplicationStatusPill(
  status?: string | null,
  outcomeStatus?: string | null,
): { dotClass: string; label: string; pillClass: string } | null {
  if (outcomeStatus === 'CLASS_ASSIGNED' || status === 'CLASS_ASSIGNED') {
    return {
      dotClass: 'bg-emerald-500',
      label: 'Đã vào lớp',
      pillClass:
        'border border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200',
    };
  }
  if (status === 'APPROVED') {
    return {
      dotClass: 'bg-emerald-500',
      label: 'Đã duyệt Đạt',
      pillClass:
        'border border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200',
    };
  }
  if (status === 'REJECTED') {
    return {
      dotClass: 'bg-rose-500',
      label: 'Không đạt',
      pillClass:
        'border border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200',
    };
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return {
      dotClass: 'bg-amber-500',
      label: 'Cần bổ sung',
      pillClass:
        'border border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200',
    };
  }
  return null;
}

function CollapseButton({
  contentId,
  expanded,
  label,
  onToggle,
}: {
  contentId: string;
  expanded: boolean;
  label: string;
  onToggle: () => void;
}) {
  const action = expanded ? 'Thu gọn' : 'Mở';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={contentId}
      aria-label={`${action} ${label}`}
      title={`${action} ${label}`}
      className="text-fg-muted hover:bg-surface-2 focus-visible:ring-accent/40 -mt-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
    >
      <ChevronDown
        className={cn('size-4 transition-transform', expanded && 'rotate-180')}
        aria-hidden="true"
      />
    </button>
  );
}

// Tiêu đề hồ sơ sinh viên + khối thông tin & điểm chuẩn phong cách Chi tiết chương trình (Drive M3).
export function DetailHero({
  className,
  cohortCode,
  cycleId,
  cycleName,
  detail,
  fullName,
  previewTotalScore,
  progressPill,
  studentCode,
  validTotalScore,
}: DetailHeroProps) {
  const statusPill = getApplicationStatusPill(detail.status, detail.outcomeStatus);
  const hasStudentCode = Boolean(studentCode && studentCode !== 'N/A');
  const [studentInfoOpen, setStudentInfoOpen] = useState(false);
  const [scoreOpen, setScoreOpen] = useState(false);

  let headerStatusNode = (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 text-[11px] font-medium text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-200">
      <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" aria-hidden="true" />
      <span>Đang chờ duyệt</span>
    </span>
  );
  if (statusPill) {
    headerStatusNode = (
      <span
        className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium ${statusPill.pillClass}`}
      >
        <span className={`size-2 rounded-full ${statusPill.dotClass}`} aria-hidden="true" />
        <span>{statusPill.label}</span>
      </span>
    );
  } else if (progressPill) {
    headerStatusNode = (
      <span
        className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium ${progressPill.className}`}
      >
        <span>Dự kiến: {progressPill.label}</span>
      </span>
    );
  }

  return (
    <section aria-label="Thông tin sinh viên và tổng điểm">
      <div className="border-line/70 border-b pb-3 sm:pb-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className="text-fg text-lg font-bold tracking-tight [overflow-wrap:anywhere] sm:text-xl">
              {fullName}
            </h1>

            {(detail.resubmitCount ?? 0) > 0 && (
              <span
                title={`Sinh viên đã sửa và nộp lại hồ sơ này ${detail.resubmitCount} lần${
                  detail.lastResubmittedAt
                    ? `, lần cuối lúc ${formatDateTime(detail.lastResubmittedAt)}`
                    : ''
                }.`}
                className="inline-flex items-center rounded-full border border-amber-200/90 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
              >
                Hồ sơ nộp lại
                {(detail.resubmitCount ?? 0) > 1 ? ` (lần ${detail.resubmitCount})` : ''}
              </span>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">{headerStatusNode}</div>
        </div>

        {cycleName ? (
          <p className="text-fg-muted mt-1 text-xs leading-relaxed [overflow-wrap:anywhere] sm:text-sm">
            <Link
              href={`/dashboard/admission-cycles/${cycleId}/applications`}
              className="hover:text-drive-blue transition-colors hover:underline dark:hover:text-blue-300"
            >
              {cycleName}
            </Link>
          </p>
        ) : null}
      </div>

      <div>
        <RuleSetFormBand
          title="Thông tin sinh viên"
          action={
            <CollapseButton
              contentId="application-student-info"
              expanded={studentInfoOpen}
              label="thông tin sinh viên"
              onToggle={() => setStudentInfoOpen((open) => !open)}
            />
          }
          collapsed={!studentInfoOpen}
          contentId="application-student-info"
        >
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div className="min-w-0">
              <dt className="text-fg-muted text-xs font-medium">MSSV</dt>
              <dd className="text-fg mt-1 flex min-h-7 items-center gap-1.5 font-semibold tabular-nums">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {hasStudentCode ? studentCode : '—'}
                </span>
                {studentCode && hasStudentCode && (
                  <CopyButton value={studentCode} label="Sao chép MSSV" />
                )}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-fg-muted text-xs font-medium">Lớp / Khóa</dt>
              <dd className="text-fg mt-1 flex min-h-7 items-center font-semibold">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {className || '—'} / {cohortCode || '—'}
                </span>
              </dd>
            </div>
          </dl>
        </RuleSetFormBand>

        <RuleSetFormBand
          title="Điểm xét tuyển"
          action={
            <CollapseButton
              contentId="application-score-info"
              expanded={scoreOpen}
              label="điểm xét tuyển"
              onToggle={() => setScoreOpen((open) => !open)}
            />
          }
          collapsed={!scoreOpen}
          contentId="application-score-info"
          collapsedSummary={
            <p className="text-fg-muted flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs leading-relaxed tabular-nums">
              <span>
                Hệ thống chấm{' '}
                <strong className="text-fg font-bold">{previewTotalScore.toFixed(2)}đ</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Bạn chấm{' '}
                <strong className="text-accent font-bold">{validTotalScore.toFixed(2)}đ</strong>
              </span>
            </p>
          }
        >
          <dl className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <dt className="text-fg-muted text-xs font-medium">Điểm hệ thống chấm</dt>
              <dd className="text-fg mt-1 text-lg font-bold tabular-nums sm:text-xl">
                {previewTotalScore.toFixed(2)}đ
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-fg-muted text-xs font-medium">Điểm bạn chấm</dt>
              <dd className="text-accent mt-1 text-lg font-bold tabular-nums sm:text-xl">
                {validTotalScore.toFixed(2)}đ
              </dd>
            </div>
          </dl>
        </RuleSetFormBand>
      </div>
    </section>
  );
}
