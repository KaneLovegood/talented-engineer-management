'use client';

import { AlertCircle, ExternalLink, GraduationCap } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';

import { CopyButton } from '@/components/ui/copy-button';
import { AttributeCard, DriveSurface, IconTile } from '@/components/ui/drive-surface';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleDetailCriteriaField } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-criteria-field';
import { CycleDetailHero } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-hero';
import { CycleDetailScheduleCard } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-schedule-card';
import { CycleOverviewLayout } from '@/features/admission-cycles/components/shared/cycle-overview-layout';
import { CycleScheduleFormCard } from '@/features/admission-cycles/components/shared/cycle-schedule-form-card';
import {
  type AdmissionCycleStatus,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDateTime, toLocalDatetimeString } from '@/lib/utils';

interface CycleDetailEditFormProps {
  endParts: { date: string; time: string };
  hideHeroHeader?: boolean;
  programDisplayName: string;
  startParts: { date: string; time: string };
  vm: AdmissionCycleDetailVM;
}

/**
 * Direct inline Edit form synchronized with `CycleOverviewLayout`:
 * - `IN_PROGRESS`: renders `CycleOverviewLayout` identically to View with only `Mô tả` editable.
 * - `DRAFT`: tight 5/7 Bento layout with day-click Casio calendar (`CycleScheduleFormCard`) and criteria picker.
 */
export function CycleDetailEditForm({
  hideHeroHeader = false,
  programDisplayName,
  vm,
}: CycleDetailEditFormProps) {
  const {
    allowPaperSubmission,
    cycle,
    description,
    eligibleUniversityYear,
    endDate,
    handleSaveEdit,
    isDraftStartPast,
    isRosterCycle,
    name,
    primaryClass,
    program,
    quota,
    setAllowPaperSubmission,
    setDescription,
    setEligibleUniversityYear,
    setEndDate,
    setName,
    setQuota,
    setStartDate,
    setStatus,
    startDate,
    status,
    statusOptions,
  } = vm;

  const minStartDate = useMemo(() => toLocalDatetimeString(new Date()), []);

  if (!cycle) {
    return null;
  }

  const canEditFull = cycle.status === 'DRAFT';
  const cycleTypeLabel = REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type;
  const isSupplementary = cycle.roundNumber > 1;
  const hasEligibleYear =
    !isRosterCycle &&
    cycle.eligibleUniversityYear !== null &&
    cycle.eligibleUniversityYear !== undefined;
  const facultyLabel = program?.facultyName?.replace(/^Khoa\s+/i, '').trim() || null;
  const majorLabel = program?.majorName?.trim() || null;
  const cycleScopeSummary = [
    cycle.academicYear || null,
    cycleTypeLabel,
    `Đợt ${cycle.roundNumber}${isSupplementary ? ' (Bổ sung)' : ''}`,
    hasEligibleYear && !canEditFull ? `Năm ${cycle.eligibleUniversityYear}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Restricted IN_PROGRESS edit: 100% identical to View except editable Description
  if (!canEditFull) {
    return (
      <form id="detail-cycle-form" onSubmit={handleSaveEdit} className="flex flex-1 flex-col">
        <CycleOverviewLayout
          heroSlot={!hideHeroHeader ? <CycleDetailHero vm={vm} /> : undefined}
          programCardProps={{
            cycleScopeText: cycleScopeSummary,
            facultyLabel,
            majorLabel,
            primaryClassHref:
              primaryClass && cycle.programId
                ? `/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`
                : null,
            primaryClassLabel: primaryClass ? primaryClass.code || primaryClass.name : null,
            programCode: program?.code ?? null,
            programHref: cycle.programId ? `/dashboard/programs/${cycle.programId}` : null,
            programName: programDisplayName,
          }}
          scheduleCardSlot={<CycleDetailScheduleCard cycle={cycle} />}
          criteriaSlot={<CycleDetailCriteriaField vm={vm} embeddedInProgramSection />}
          descriptionHeaderActionSlot={
            <span className="bg-drive-blue-container text-drive-blue-on-container inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold dark:bg-blue-950/70 dark:text-blue-200">
              Đợt đang diễn ra chỉ cập nhật được mô tả
            </span>
          }
          descriptionSlot={
            <textarea
              id="cycle-note"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Thông tin thêm về đối tượng, điều kiện hoặc ghi chú cho sinh viên..."
              className="focus:border-drive-blue focus:ring-drive-blue/15 mt-2 min-h-[84px] w-full resize-y rounded-xl border border-slate-300/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />
          }
        />
      </form>
    );
  }

  return (
    <form id="detail-cycle-form" onSubmit={handleSaveEdit} className="flex flex-1 flex-col gap-4">
      {/* 1. Hero row aligned identically with View mode */}
      {!hideHeroHeader && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0 flex-1">
            <input
              id="cycle-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nhập tên đợt xét duyệt..."
              aria-label="Tên đợt xét duyệt"
              className="focus:border-drive-blue dark:focus:border-drive-blue w-full border-0 border-b border-slate-300 bg-transparent px-0 pt-0.5 pb-1 text-xl font-bold tracking-tight text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:ring-0 focus:outline-none sm:text-2xl dark:border-neutral-600 dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
            <label htmlFor="cycle-status" className="sr-only">
              Trạng thái
            </label>
            <select
              id="cycle-status"
              aria-label="Trạng thái"
              value={status}
              onChange={(e) => setStatus(e.target.value as AdmissionCycleStatus)}
              className="focus:border-drive-blue focus:ring-drive-blue/20 h-9 cursor-pointer rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 shadow-2xs outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {isDraftStartPast && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Thời gian bắt đầu dự kiến đã qua ({formatDateTime(cycle.applicationStartAt)}). Vui lòng
            nhấn ngày mới trên lịch để cập nhật trước khi kích hoạt đợt.
          </span>
        </div>
      )}

      {/* Row 1: Tightened Program/Config card (5 cols) + Interactive Casio Calendar (7 cols) */}
      <section
        aria-label="Thông số và lịch nhận hồ sơ"
        className="grid grid-cols-1 gap-3 md:grid-cols-12"
      >
        <AttributeCard className="justify-start gap-3.5 rounded-2xl border-slate-200/80 p-4 md:col-span-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <IconTile className="size-8.5 rounded-lg">
                  <GraduationCap className="size-4" />
                </IconTile>
                <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
                  Chương trình & cấu hình
                </span>
              </div>
              {program?.code && (
                <span className="bg-drive-card inline-flex items-center gap-1 rounded-full border border-slate-200/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
                  <span>{program.code}</span>
                  <CopyButton value={program.code} label="Sao chép mã chương trình" />
                </span>
              )}
            </div>

            <div>
              {cycle.programId ? (
                <Link
                  href={`/dashboard/programs/${cycle.programId}`}
                  className="hover:text-drive-blue inline-flex items-center gap-1.5 text-base font-bold tracking-tight text-slate-900 transition-colors hover:underline sm:text-lg dark:text-neutral-100"
                >
                  <span className="break-words">{programDisplayName}</span>
                  <ExternalLink className="text-drive-blue size-3.5 shrink-0" />
                </Link>
              ) : (
                <p className="text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-neutral-100">
                  {programDisplayName}
                </p>
              )}
              <p className="mt-0.5 text-xs font-medium text-slate-500 tabular-nums dark:text-neutral-400">
                {cycleScopeSummary}
              </p>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-200/70 pt-3 dark:border-neutral-800">
            {!isRosterCycle && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cycle-quota"
                    className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400"
                  >
                    Chỉ tiêu (SV)
                  </label>
                  <input
                    id="cycle-quota"
                    type="number"
                    min={1}
                    value={quota}
                    onChange={(e) => setQuota(e.target.value)}
                    placeholder="Không giới hạn"
                    className="focus:border-drive-blue focus:ring-drive-blue/15 mt-1.5 h-9.5 w-full rounded-xl border border-slate-300/90 bg-white px-3 text-sm font-semibold text-slate-900 tabular-nums transition outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cycle-eligible-year"
                    className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400"
                  >
                    Năm xét tuyển
                  </label>
                  <select
                    id="cycle-eligible-year"
                    value={eligibleUniversityYear}
                    onChange={(e) => setEligibleUniversityYear(e.target.value)}
                    className="focus:border-drive-blue focus:ring-drive-blue/15 mt-1.5 h-9.5 w-full rounded-xl border border-slate-300/90 bg-white px-3 text-sm font-semibold text-slate-900 transition outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  >
                    <option value="">-- Chọn năm --</option>
                    {[1, 2, 3, 4, 5, 6].map((yearOption) => (
                      <option key={yearOption} value={String(yearOption)}>
                        Năm {yearOption}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <label
              htmlFor="allowPaperSubmission"
              className="bg-drive-bg flex cursor-pointer items-start gap-2.5 rounded-xl px-3 py-2.5 text-xs transition-colors hover:bg-slate-100/90 dark:bg-neutral-800/70 dark:hover:bg-neutral-800"
            >
              <input
                type="checkbox"
                id="allowPaperSubmission"
                checked={allowPaperSubmission}
                onChange={(e) => setAllowPaperSubmission(e.target.checked)}
                className="text-drive-blue focus:ring-drive-blue mt-0.5 size-4 rounded border-slate-300 dark:border-neutral-600"
              />
              <span className="leading-snug text-slate-600 dark:text-neutral-300">
                <strong className="block font-semibold text-slate-900 dark:text-neutral-100">
                  Cho phép nộp hồ sơ giấy tại Khoa
                </strong>
                Sinh viên có thể in đơn và nộp trực tiếp tại Văn phòng Khoa.
              </span>
            </label>
          </div>
        </AttributeCard>

        <CycleScheduleFormCard
          cycleName={name || cycle.name}
          startDate={startDate}
          endDate={endDate}
          minStartDate={minStartDate}
          isStartInPast={isDraftStartPast}
          status={status}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
        />
      </section>

      {/* Row 2: Bộ tiêu chí áp dụng & Mô tả */}
      <DriveSurface
        as="section"
        aria-label="Bộ tiêu chí và mô tả đợt"
        className="flex flex-col p-4 sm:p-5"
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
              Bộ tiêu chí áp dụng <span className="text-rose-500">*</span>
            </h2>
            <Link
              href="/dashboard/scoring"
              className="text-drive-blue inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            >
              <span>Quản lý bộ tiêu chí</span>
              <ExternalLink className="size-3" />
            </Link>
          </div>
          <div className="mt-2.5">
            <CycleDetailCriteriaField vm={vm} embeddedInProgramSection />
          </div>
        </div>

        <div className="my-4 border-t border-slate-200/80 dark:border-neutral-800" />

        <div>
          <label
            htmlFor="cycle-note"
            className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400"
          >
            Mô tả
          </label>
          <textarea
            id="cycle-note"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Thông tin thêm về đối tượng, điều kiện hoặc ghi chú cho sinh viên..."
            className="focus:border-drive-blue focus:ring-drive-blue/15 mt-2 min-h-[84px] w-full resize-y rounded-xl border border-slate-300/80 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500"
          />
        </div>
      </DriveSurface>
    </form>
  );
}
