'use client';

import { AlertCircle, ExternalLink } from 'lucide-react';
import Link from 'next/link';

import { CopyButton } from '@/components/ui/copy-button';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { CycleDetailCriteriaField } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-criteria-field';
import { CycleDetailHero } from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-hero';
import {
  CycleDetailScheduleBadge,
  CycleDetailScheduleCard,
} from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-schedule-card';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import { CycleOverviewLayout } from '@/features/admission-cycles/components/shared/cycle-overview-layout';
import { CycleScheduleFormCard } from '@/features/admission-cycles/components/shared/cycle-schedule-form-card';
import {
  type AdmissionCycleStatus,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDateTime } from '@/lib/utils';

interface CycleDetailEditFormProps {
  endParts: { date: string; time: string };
  hideHeroHeader?: boolean;
  programDisplayName: string;
  startParts: { date: string; time: string };
  vm: AdmissionCycleDetailVM;
}

/**
 * Concept G — Direct inline Edit form synchronized 1:1 with View (`CycleOverviewLayout`) & Create:
 * - `IN_PROGRESS`: renders `CycleOverviewLayout` identically to View with editable `Mô tả`.
 * - `DRAFT`: matching 4 hairline-divided F-pattern bands with shared `CycleScheduleFormCard`.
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
  const roundLabel = `Đợt ${cycle.roundNumber}${isSupplementary ? ' · Bổ sung' : ''}`;
  const eligibleYearLabel = hasEligibleYear
    ? `Sinh viên năm ${cycle.eligibleUniversityYear}`
    : null;
  const cycleScopeSummary = [
    cycle.academicYear || null,
    cycleTypeLabel,
    `Đợt ${cycle.roundNumber}${isSupplementary ? ' (Bổ sung)' : ''}`,
    hasEligibleYear && !canEditFull ? `Năm ${cycle.eligibleUniversityYear}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  let quotaLabel: string | null = null;
  if (!isRosterCycle) {
    quotaLabel = cycle.quota ? `${cycle.quota} SV` : 'Không giới hạn';
  }
  const submissionMethodLabel = cycle.allowPaperSubmission
    ? 'Trực tuyến & bản giấy'
    : 'Chỉ trực tuyến';

  // Restricted IN_PROGRESS edit: 100% identical to View except editable Description
  if (!canEditFull) {
    return (
      <form id="detail-cycle-form" onSubmit={handleSaveEdit} className="flex flex-1 flex-col">
        <CycleOverviewLayout
          heroSlot={!hideHeroHeader ? <CycleDetailHero vm={vm} /> : undefined}
          programCardProps={{
            academicYear: cycle.academicYear || null,
            cycleTypeLabel,
            eligibleYearLabel,
            facultyLabel,
            isSupplementary,
            majorLabel,
            primaryClassHref:
              primaryClass && cycle.programId
                ? `/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`
                : null,
            primaryClassLabel: primaryClass ? primaryClass.code || primaryClass.name : null,
            programCode: program?.code ?? null,
            programHref: cycle.programId ? `/dashboard/programs/${cycle.programId}` : null,
            programName: programDisplayName,
            quotaLabel,
            roundLabel,
            submissionMethodLabel,
          }}
          scheduleBadgeSlot={<CycleDetailScheduleBadge cycle={cycle} />}
          scheduleCardSlot={<CycleDetailScheduleCard cycle={cycle} wide />}
          criteriaSlot={<CycleDetailCriteriaField vm={vm} embeddedInProgramSection />}
          descriptionHeaderActionSlot={
            <span className="bg-drive-blue-container text-drive-blue-on-container inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium dark:bg-blue-950/70 dark:text-blue-200">
              Chỉ cập nhật được mô tả
            </span>
          }
          descriptionSlot={
            <textarea
              id="cycle-note"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Thêm ghi chú hoặc lưu ý cho sinh viên..."
              className="bg-drive-card/55 focus:border-drive-blue w-full resize-y rounded-xl border border-slate-200/90 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 transition-colors outline-none placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-800/50 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-neutral-900"
            />
          }
        />
      </form>
    );
  }

  return (
    <form id="detail-cycle-form" onSubmit={handleSaveEdit} className="flex flex-1 flex-col">
      {/* Hero Underline Input synchronized with Create */}
      {!hideHeroHeader && (
        <div className="flex flex-col gap-3.5 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-start sm:justify-between sm:gap-6 dark:border-neutral-800">
          <div className="flex shrink-0 items-center gap-2 self-start sm:order-last sm:pt-1">
            <label htmlFor="cycle-status" className="sr-only">
              Trạng thái
            </label>
            <select
              id="cycle-status"
              aria-label="Trạng thái"
              value={status}
              onChange={(event) => setStatus(event.target.value as AdmissionCycleStatus)}
              className="focus:border-drive-blue focus:ring-drive-blue/20 min-h-9 cursor-pointer rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 shadow-2xs outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 flex-1 sm:order-first">
            <input
              id="cycle-name"
              type="text"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nhập tên đợt xét duyệt..."
              aria-label="Tên đợt xét duyệt"
              className="focus:border-drive-blue dark:focus:border-drive-blue w-full border-0 border-b border-slate-300 bg-transparent px-0 pt-1 pb-1.5 text-lg font-bold tracking-tight text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:ring-0 focus:outline-none sm:text-xl lg:text-2xl dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-slate-500"
            />
          </div>
        </div>
      )}

      {isDraftStartPast && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Thời gian bắt đầu dự kiến đã qua ({formatDateTime(cycle.applicationStartAt)}). Bạn vẫn
            có thể lưu bản nháp hoặc cập nhật lại ngày mới trên lịch trước khi kích hoạt đợt.
          </span>
        </div>
      )}

      {/* 4 Hairline-Divided F-Pattern Bands matching View & Create */}
      <div className="pt-2">
        {/* Band 1: Chương trình áp dụng */}
        <CycleFormBand title="Chương trình áp dụng" caption="Phạm vi & chỉ tiêu">
          <div className="space-y-3.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {cycle.programId ? (
                  <Link
                    href={`/dashboard/programs/${cycle.programId}`}
                    className="text-drive-blue hover:text-drive-blue-hover inline-flex items-center gap-1.5 text-base font-semibold tracking-tight transition-colors hover:underline sm:text-lg dark:text-blue-300"
                  >
                    <span className="break-words">{programDisplayName}</span>
                    <ExternalLink className="size-4 shrink-0" />
                  </Link>
                ) : (
                  <p className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-neutral-100">
                    {programDisplayName}
                  </p>
                )}
                {program?.code && (
                  <span className="bg-drive-card inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-300">
                    <span>{program.code}</span>
                    <CopyButton value={program.code} label="Sao chép mã chương trình" />
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums sm:text-sm dark:text-neutral-400">
                {cycleScopeSummary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!isRosterCycle && (
                <>
                  <div className="focus-within:border-drive-blue flex min-h-10 w-44 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 transition-colors focus-within:ring-2 focus-within:ring-blue-500/15 hover:border-slate-400 dark:border-neutral-700 dark:bg-neutral-900">
                    <label
                      htmlFor="cycle-quota"
                      className="shrink-0 text-xs font-medium text-slate-500 dark:text-neutral-400"
                    >
                      Chỉ tiêu (SV):
                    </label>
                    <input
                      id="cycle-quota"
                      type="number"
                      min={1}
                      value={quota}
                      onChange={(event) => setQuota(event.target.value)}
                      placeholder="∞"
                      className="w-full min-w-0 bg-transparent text-sm font-semibold text-slate-900 tabular-nums outline-none dark:text-neutral-100"
                    />
                  </div>

                  <div className="focus-within:border-drive-blue flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 transition-colors focus-within:ring-2 focus-within:ring-blue-500/15 hover:border-slate-400 dark:border-neutral-700 dark:bg-neutral-900">
                    <label
                      htmlFor="cycle-eligible-year"
                      className="shrink-0 text-xs font-medium text-slate-500 dark:text-neutral-400"
                    >
                      Năm xét:
                    </label>
                    <select
                      id="cycle-eligible-year"
                      value={eligibleUniversityYear}
                      onChange={(event) => setEligibleUniversityYear(event.target.value)}
                      className="cursor-pointer bg-transparent text-sm font-semibold text-slate-900 outline-none dark:bg-neutral-900 dark:text-neutral-100"
                    >
                      <option value="">-- Chọn --</option>
                      {[1, 2, 3, 4, 5, 6].map((yearOption) => (
                        <option key={yearOption} value={String(yearOption)}>
                          Năm {yearOption}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <label
                htmlFor="allowPaperSubmission"
                title="Mặc định luôn hỗ trợ nộp trực tuyến. Bật tùy chọn này để nhận thêm hồ sơ giấy trực tiếp tại Văn phòng Khoa."
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 select-none dark:text-neutral-200"
              >
                <input
                  type="checkbox"
                  id="allowPaperSubmission"
                  checked={allowPaperSubmission}
                  onChange={(event) => setAllowPaperSubmission(event.target.checked)}
                  className="text-drive-blue focus:ring-drive-blue size-4 shrink-0 rounded border-slate-300 dark:border-neutral-600"
                />
                <span>Nhận hồ sơ bản giấy</span>
              </label>
            </div>
          </div>
        </CycleFormBand>

        {/* Band 2: Thời gian nhận hồ sơ (shared Google Calendar Form Band) */}
        <CycleScheduleFormCard
          cycleName={name || cycle.name}
          startDate={startDate}
          endDate={endDate}
          isStartInPast={isDraftStartPast}
          status={status}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
        />

        {/* Band 3: Bộ tiêu chí áp dụng */}
        <CycleFormBand
          title="Bộ tiêu chí áp dụng"
          required
          badge={
            <Link
              href="/dashboard/scoring"
              className="text-drive-blue inline-flex items-center gap-1 text-xs font-semibold hover:underline dark:text-blue-300"
            >
              <span>Quản lý bộ tiêu chí</span>
              <ExternalLink className="size-3" />
            </Link>
          }
        >
          <CycleDetailCriteriaField vm={vm} embeddedInProgramSection />
        </CycleFormBand>

        {/* Band 4: Mô tả */}
        <CycleFormBand title="Mô tả" caption="Không bắt buộc" labelFor="cycle-note">
          <textarea
            id="cycle-note"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Thêm ghi chú hoặc lưu ý cho sinh viên..."
            className="bg-drive-card/55 focus:border-drive-blue w-full resize-y rounded-xl border border-slate-200/90 px-3.5 py-2.5 text-sm leading-relaxed text-slate-800 transition-colors outline-none placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-neutral-700 dark:bg-neutral-800/50 dark:text-neutral-100 dark:placeholder:text-neutral-500 dark:focus:bg-neutral-900"
          />
        </CycleFormBand>
      </div>
    </form>
  );
}
