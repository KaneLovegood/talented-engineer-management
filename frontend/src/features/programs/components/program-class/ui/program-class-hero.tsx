'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { CopyButton } from '@/components/ui/copy-button';
import { MaterialOpenInNewIcon } from '@/components/ui/material-icons';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import type { CycleProposalDetail } from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProgramClass, ProgramSummary } from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

import {
  formatCohortDisplay,
  formatFacultyDisplayName,
  getProposalChipMeta,
} from '../lib/program-class-helpers';

interface ProgramClassHeroProps {
  canManageClasses: boolean;
  currentClass?: ProgramClass;
  isStudent: boolean;
  primaryCycleExists: boolean;
  program: ProgramSummary;
  proposalDetail?: CycleProposalDetail | null;
  proposalStatus: string;
  totalStudents: number;
}

/**
 * Class detail Hero & tonal metadata strip inspired by ProgramDetailView (`ProgramInfoTiles`)
 * and AdmissionCycleDetailView (`CycleDetailHero` + `CycleProgramSummaryCard`).
 */
export function ProgramClassHero({
  canManageClasses,
  currentClass,
  isStudent,
  primaryCycleExists,
  program,
  proposalDetail,
  proposalStatus,
  totalStudents,
}: ProgramClassHeroProps) {
  const [classInfoOpen, setClassInfoOpen] = useState(false);
  const classTitle = currentClass?.name || currentClass?.code || 'Danh sách lớp';
  const classCode = currentClass?.code ?? '';
  const capacity = currentClass?.capacity ?? null;
  const fillPercent = capacity ? Math.min(100, Math.round((totalStudents / capacity) * 100)) : null;

  const facultyDisplay = formatFacultyDisplayName(program.facultyName, program.majorName);
  const cohortDisplay = formatCohortDisplay(program.entryCohortCode, program.entryYear);

  const proposalChip = primaryCycleExists
    ? getProposalChipMeta(proposalStatus, proposalDetail, currentClass?.isAnnounced)
    : null;

  const announcedDateLabel = currentClass?.announcedAt
    ? new Date(currentClass.announcedAt).toLocaleDateString('vi-VN')
    : 'Đã chốt';

  return (
    <div className="space-y-4">
      {/* 1. Document Title + Google M3 Tonal Status Chips */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight break-words text-slate-900 sm:text-2xl dark:text-neutral-100">
            {classTitle}
          </h1>
          {classCode ? (
            <CopyButton
              value={classCode}
              label="Sao chép mã lớp"
              className="hover:text-drive-blue text-slate-500"
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          {currentClass?.isAnnounced ? (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 shadow-2xs dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-500" />
              <span>Đã công bố lớp ({announcedDateLabel})</span>
            </span>
          ) : currentClass && !isStudent && canManageClasses ? (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-100/80 px-3.5 text-xs font-semibold text-slate-700 shadow-2xs dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-slate-400" />
              <span>Chưa công bố lớp</span>
            </span>
          ) : null}

          {proposalChip ? (
            <span
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-2xs',
                proposalChip.badgeClass,
              )}
            >
              <span
                aria-hidden="true"
                className={cn('size-2 shrink-0 rounded-full', proposalChip.dotClass)}
              />
              <span>{proposalChip.label}</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* 2. Clean 2-Card Class Overview Band (collapsible, matching application DetailHero) */}
      <CycleFormBand
        title="Thông tin lớp"
        collapsed={!classInfoOpen}
        contentId="program-class-overview-info"
        action={
          <button
            type="button"
            onClick={() => setClassInfoOpen((open) => !open)}
            aria-expanded={classInfoOpen}
            aria-controls="program-class-overview-info"
            aria-label={`${classInfoOpen ? 'Thu gọn' : 'Mở'} thông tin lớp`}
            title={`${classInfoOpen ? 'Thu gọn' : 'Mở'} thông tin lớp`}
            className="text-fg-muted hover:bg-surface-2 focus-visible:ring-accent/40 -mt-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2"
          >
            <ChevronDown
              className={cn('size-4 transition-transform', classInfoOpen && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
        }
        collapsedSummary={
          <p className="text-fg-muted flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs leading-relaxed sm:text-sm">
            <Link
              href={`/dashboard/programs/${program.id}`}
              className="text-drive-blue hover:text-drive-blue-hover font-semibold transition-colors hover:underline dark:text-blue-300"
            >
              {program.name}
            </Link>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-fg font-semibold">{cohortDisplay}</strong> (Năm{' '}
              {program.talentedEngineerYear ?? 1})
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Sĩ số{' '}
              <strong className="text-fg font-semibold">
                {totalStudents}
                {capacity ? ` / ${capacity}` : ''}
              </strong>
            </span>
          </p>
        }
      >
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Card 1: Chương trình & đơn vị quản lý */}
          <div className="bg-drive-card/60 flex min-w-0 flex-col justify-between gap-2 rounded-2xl p-4 sm:px-5 sm:py-4 lg:col-span-7 dark:bg-neutral-800/60">
            <span className="text-xs text-slate-500 dark:text-neutral-400">Chương trình</span>
            <Link
              href={`/dashboard/programs/${program.id}`}
              title={program.code ? `${program.name} (${program.code})` : program.name}
              className="text-drive-blue hover:text-drive-blue-hover inline-flex items-start gap-1.5 text-sm leading-snug font-bold transition-colors hover:underline sm:text-[15px] dark:text-blue-300"
            >
              <span>{program.name}</span>
              <MaterialOpenInNewIcon className="mt-0.5 size-3.5 shrink-0 opacity-80" />
            </Link>
            <p
              className="truncate text-xs text-slate-500 dark:text-neutral-400"
              title={
                program.majorName ? `${facultyDisplay} · ${program.majorName}` : facultyDisplay
              }
            >
              {program.majorName ? `${facultyDisplay} · ${program.majorName}` : facultyDisplay}
            </p>
          </div>

          {/* Card 2: Khóa & Sĩ số */}
          <div className="bg-drive-card/60 flex min-w-0 flex-col justify-center rounded-2xl p-4 sm:px-5 sm:py-4 lg:col-span-5 dark:bg-neutral-800/60">
            <dl className="grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Khóa</dt>
                <dd className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-base font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                    {cohortDisplay}
                  </span>
                  <span className="bg-drive-blue-container/70 text-drive-blue-on-container inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold dark:bg-blue-950/75 dark:text-blue-200">
                    Năm {program.talentedEngineerYear ?? 1}
                  </span>
                </dd>
              </div>

              <div className="min-w-0">
                <dt className="text-xs text-slate-500 dark:text-neutral-400">Sĩ số</dt>
                <dd className="mt-1.5 space-y-1.5">
                  <span className="block text-base font-bold text-slate-900 tabular-nums dark:text-neutral-100">
                    {totalStudents}
                    {capacity ? ` / ${capacity}` : ''}
                  </span>
                  {fillPercent !== null ? (
                    <div
                      className="h-1.5 w-full max-w-28 overflow-hidden rounded-full bg-slate-200/80 dark:bg-neutral-800"
                      title={`${fillPercent}% chỉ tiêu lớp`}
                    >
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          fillPercent >= 100 ? 'bg-emerald-600' : 'bg-drive-blue',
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
      </CycleFormBand>
    </div>
  );
}
