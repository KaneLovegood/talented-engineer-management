'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { CopyButton } from '@/components/ui/copy-button';
import { MaterialOpenInNewIcon } from '@/components/ui/material-icons';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import type { CycleProposalDetail } from '@/features/admission-cycles/types/admission-cycle.types';
import {
  formatShortDate,
  getCycleTypeLabel,
  getProposalStatusMeta,
} from '@/features/final-results/lib/proposal-queue-helpers';
import {
  formatCohortDisplay,
  formatFacultyDisplayName,
} from '@/features/programs/components/program-class/lib/program-class-helpers';
import type { ProgramClass, ProgramSummary } from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

interface ProposalOverviewHeroProps {
  classLabel: string;
  currentClass: ProgramClass | null;
  detail: CycleProposalDetail;
  program: ProgramSummary | null;
}

function buildListHeading(cycleType: string, classCode?: string | null): string {
  let prefix: string;
  switch (cycleType) {
    case 'PROMOTION':
      prefix = 'Danh sách chuyển tiếp';
      break;
    case 'COMPLETION':
      prefix = 'Danh sách hoàn thành';
      break;
    case 'SUPPLEMENTARY_RECRUITMENT':
      prefix = 'Danh sách tuyển bổ sung';
      break;
    default:
      prefix = 'Danh sách trúng tuyển';
      break;
  }
  return classCode ? `${prefix} lớp ${classCode}` : prefix;
}

/**
 * Thông tin khái quát chương trình, lớp và chỉ tiêu đề xuất tại trang chi tiết Phê duyệt
 * (đồng bộ kiểu hiển thị với ProgramClassHero, có thể thu gọn nhanh).
 */
export function ProposalOverviewHero({
  classLabel,
  currentClass,
  detail,
  program,
}: ProposalOverviewHeroProps) {
  const [infoOpen, setInfoOpen] = useState(true);
  const { candidates, cycle, proposal, stats } = detail;

  const classCode = currentClass?.code || classLabel || '';
  const heading = buildListHeading(cycle.type, currentClass?.code || null);
  const statusMeta = getProposalStatusMeta(proposal.status, proposal.rectorDecision);

  const proposedCount = stats.proposedCount || candidates.length;
  const quota = stats.quota ?? cycle.quota ?? currentClass?.capacity ?? null;
  const isOverQuota = typeof quota === 'number' && proposedCount > quota;
  const fillPercent = quota ? Math.min(100, Math.round((proposedCount / quota) * 100)) : null;

  const programName = program?.name || cycle.programName || cycle.name;
  const facultyDisplay = formatFacultyDisplayName(
    program?.facultyName || cycle.facultyName,
    program?.majorName,
  );
  const cohortDisplay = program
    ? formatCohortDisplay(program.entryCohortCode, program.entryYear)
    : null;
  const cycleMeta = [
    getCycleTypeLabel(cycle.type),
    `Đợt ${cycle.roundNumber}${cycle.academicYear ? ` (${cycle.academicYear})` : ''}`,
    proposal.proposedAt ? `Trình ngày ${formatShortDate(proposal.proposedAt)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const notes: Array<{ author: string; text: string }> = [];
  if (proposal.proposalNotes) {
    notes.push({
      author: proposal.proposedBy?.name
        ? `Đơn vị trình (${proposal.proposedBy.name})`
        : 'Đơn vị trình',
      text: proposal.proposalNotes,
    });
  }
  if (proposal.academicAffairsNotes) {
    notes.push({
      author: proposal.academicAffairsReviewedBy?.name
        ? `Phòng Đào tạo (${proposal.academicAffairsReviewedBy.name})`
        : 'Phòng Đào tạo',
      text: proposal.academicAffairsNotes,
    });
  }
  if (proposal.rectorDecisionNo || proposal.rectorNotes) {
    const text = [
      proposal.rectorDecisionNo ? `Số QĐ: ${proposal.rectorDecisionNo}` : null,
      proposal.rectorNotes,
    ]
      .filter(Boolean)
      .join(' — ');
    if (text) {
      notes.push({ author: 'Ban Giám hiệu', text });
    }
  }
  if (proposal.academicAffairsReturnNotes && proposal.status === 'REJECTED') {
    notes.push({ author: 'Ghi chú trả kết quả', text: proposal.academicAffairsReturnNotes });
  }

  return (
    <div className="space-y-4">
      {/* 1. Tiêu đề danh sách & trạng thái phê duyệt */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight break-words text-slate-900 sm:text-2xl dark:text-neutral-100">
            {heading}
          </h1>
          {currentClass?.code ? (
            <CopyButton
              value={currentClass.code}
              label="Sao chép mã lớp"
              className="hover:text-drive-blue text-slate-500"
            />
          ) : null}
        </div>

        <span
          className={cn(
            'inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-full px-3.5 text-xs font-semibold shadow-2xs sm:self-center',
            statusMeta.badgeClass,
          )}
        >
          <span
            aria-hidden="true"
            className={cn('size-2 shrink-0 rounded-full', statusMeta.dotClass)}
          />
          <span>{statusMeta.label}</span>
        </span>
      </div>

      {/* 2. Thông tin khái quát chương trình & lớp (có nút thu gọn/mở rộng) */}
      <CycleFormBand
        title="Thông tin chương trình & lớp"
        collapsed={!infoOpen}
        contentId="proposal-overview-info"
        action={
          <button
            type="button"
            onClick={() => setInfoOpen((open) => !open)}
            aria-expanded={infoOpen}
            aria-controls="proposal-overview-info"
            aria-label={`${infoOpen ? 'Thu gọn' : 'Mở'} thông tin chương trình và lớp`}
            title={`${infoOpen ? 'Thu gọn' : 'Mở'} thông tin chương trình và lớp`}
            className="text-fg-muted hover:bg-surface-2 focus-visible:ring-accent/40 -mt-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <ChevronDown
              className={cn('size-4 transition-transform', infoOpen && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
        }
        collapsedSummary={
          <p className="text-fg-muted flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs leading-relaxed sm:text-sm">
            <Link
              href={`/dashboard/programs/${encodeURIComponent(cycle.programId)}`}
              className="text-drive-blue hover:text-drive-blue-hover font-semibold transition-colors hover:underline dark:text-blue-300"
            >
              {programName}
            </Link>
            {cohortDisplay ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-fg font-semibold">{cohortDisplay}</strong>
                  {program?.talentedEngineerYear ? ` (Năm ${program.talentedEngineerYear})` : ''}
                </span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Đề xuất{' '}
              <strong
                className={cn(
                  'font-semibold',
                  isOverQuota ? 'text-rose-600 dark:text-rose-300' : 'text-fg',
                )}
              >
                {proposedCount}
                {quota ? ` / ${quota}` : ''} SV
              </strong>
            </span>
          </p>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Card 1: Chương trình & Đợt xét */}
            <div className="bg-drive-card/60 flex min-w-0 flex-col justify-between gap-2 rounded-2xl p-4 sm:px-5 sm:py-4 lg:col-span-7 dark:bg-neutral-800/60">
              <span className="text-xs text-slate-500 dark:text-neutral-400">Chương trình</span>
              <Link
                href={`/dashboard/programs/${encodeURIComponent(cycle.programId)}`}
                title={program?.code ? `${programName} (${program.code})` : programName}
                className="text-drive-blue hover:text-drive-blue-hover inline-flex items-start gap-1.5 text-sm leading-snug font-bold transition-colors hover:underline sm:text-[15px] dark:text-blue-300"
              >
                <span>{programName}</span>
                <MaterialOpenInNewIcon className="mt-0.5 size-3.5 shrink-0 opacity-80" />
              </Link>
              <p className="truncate text-xs text-slate-500 dark:text-neutral-400">
                {program?.majorName ? `${facultyDisplay} · ${program.majorName}` : facultyDisplay}
              </p>
              <p className="text-xs text-slate-500 dark:text-neutral-400">{cycleMeta}</p>
            </div>

            {/* Card 2: Lớp, Khóa & Chỉ tiêu đề xuất */}
            <div className="bg-drive-card/60 flex min-w-0 flex-col justify-center rounded-2xl p-4 sm:px-5 sm:py-4 lg:col-span-5 dark:bg-neutral-800/60">
              <dl className="grid grid-cols-2 gap-4">
                <div className="min-w-0">
                  <dt className="text-xs text-slate-500 dark:text-neutral-400">Lớp & Khóa</dt>
                  <dd className="mt-1.5 space-y-1">
                    {currentClass ? (
                      <Link
                        href={`/dashboard/programs/${encodeURIComponent(cycle.programId)}/classes/${encodeURIComponent(currentClass.id)}`}
                        className="text-drive-blue hover:text-drive-blue-hover block truncate font-mono text-sm font-bold hover:underline sm:text-base dark:text-blue-300"
                      >
                        {currentClass.code}
                      </Link>
                    ) : (
                      <span className="block truncate font-mono text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
                        {classCode || '—'}
                      </span>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cohortDisplay ? (
                        <span className="font-mono text-xs font-semibold text-slate-600 dark:text-neutral-300">
                          {cohortDisplay}
                        </span>
                      ) : null}
                      {program?.talentedEngineerYear ? (
                        <span className="bg-drive-blue-container/70 text-drive-blue-on-container inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold dark:bg-blue-950/75 dark:text-blue-200">
                          Năm {program.talentedEngineerYear}
                        </span>
                      ) : null}
                    </div>
                  </dd>
                </div>

                <div className="min-w-0">
                  <dt className="text-xs text-slate-500 dark:text-neutral-400">
                    Đề xuất / Chỉ tiêu
                  </dt>
                  <dd className="mt-1.5 space-y-1.5">
                    <span
                      className={cn(
                        'block text-base font-bold tabular-nums',
                        isOverQuota
                          ? 'text-rose-600 dark:text-rose-300'
                          : 'text-slate-900 dark:text-neutral-100',
                      )}
                    >
                      {proposedCount}
                      {quota ? ` / ${quota}` : ''}
                    </span>
                    {fillPercent !== null ? (
                      <div
                        className="h-1.5 w-full max-w-28 overflow-hidden rounded-full bg-slate-200/80 dark:bg-neutral-700"
                        title={`${fillPercent}% chỉ tiêu`}
                      >
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            isOverQuota ? 'bg-rose-600' : 'bg-drive-blue',
                          )}
                          style={{ width: `${fillPercent}%` }}
                        />
                      </div>
                    ) : null}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Ghi chú / ý kiến các cấp (chỉ hiện khi có) */}
          {notes.length > 0 ? (
            <div className="bg-drive-card/55 space-y-1.5 rounded-2xl px-4 py-3 text-xs dark:bg-neutral-800/50">
              {notes.map((entry, idx) => (
                <p
                  key={`${entry.author}-${idx}`}
                  className="leading-relaxed text-slate-600 dark:text-neutral-300"
                >
                  <strong className="font-semibold text-slate-800 dark:text-neutral-100">
                    {entry.author}:
                  </strong>{' '}
                  {entry.text}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </CycleFormBand>
    </div>
  );
}
