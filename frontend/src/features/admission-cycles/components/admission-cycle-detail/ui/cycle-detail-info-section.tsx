'use client';

import { AlertCircle, ArrowRight, ExternalLink } from 'lucide-react';
import Link from 'next/link';

import { CopyButton } from '@/components/ui/copy-button';
import { DriveSurface } from '@/components/ui/drive-surface';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import {
  type AdmissionCycleStatus,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDateTime, toLocalDatetimeString } from '@/lib/utils';

import { CycleDetailCriteriaField } from './cycle-detail-criteria-field';
import { CycleStatusSelector } from './cycle-status-selector';

function formatProgramDisplayName(
  program?: { name: string; entryCohortCode?: string; majorCode?: string } | null,
  fallbackId?: string,
): string {
  if (!program) {
    return fallbackId || '—';
  }
  const cohort = program.entryCohortCode?.trim();
  const cohortNum = cohort?.replace(/^K/i, '');
  const nameLower = program.name.toLowerCase();
  const alreadyHasCohort = Boolean(
    cohort &&
    (nameLower.includes(cohort.toLowerCase()) ||
      (cohortNum && nameLower.includes(`k${cohortNum.toLowerCase()}`))),
  );
  if (alreadyHasCohort) {
    return program.name;
  }
  return cohort ? `${program.name} (${cohort})` : program.name;
}

function splitDateTimeParts(isoString?: string | null): { date: string; time: string } {
  const formatted = formatDateTime(isoString);
  if (!formatted.includes(' ')) {
    return { date: formatted, time: '' };
  }
  const [time, date] = formatted.split(' ');
  return { date: date || formatted, time: time || '' };
}

interface CycleDetailInfoSectionProps {
  vm: AdmissionCycleDetailVM;
}

// Khối Hero & Thông tin đợt xét duyệt chuẩn Google Workspace / Drive M3 (đồng bộ ProgramInfoTiles)
export function CycleDetailInfoSection({ vm }: CycleDetailInfoSectionProps) {
  const {
    allowPaperSubmission,
    cycle,
    description,
    eligibleUniversityYear,
    endDate,
    handleSaveEdit,
    isDraftStartPast,
    isEditing,
    isRosterCycle,
    name,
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

  const canEditFull = isEditing && cycle.status === 'DRAFT';
  const isSupplementary = cycle.roundNumber > 1;
  const startParts = splitDateTimeParts(cycle.applicationStartAt);
  const endParts = splitDateTimeParts(cycle.applicationEndAt);

  return (
    <form id="detail-cycle-form" onSubmit={handleSaveEdit} className="flex flex-1 flex-col gap-3.5">
      {/* 1. Hàng tiêu đề Hero (tương tự ProgramInfoTiles / ProgramInfoForm) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0 flex-1">
          {canEditFull ? (
            <input
              id="cycle-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nhập tên đợt xét tuyển..."
              aria-label="Tên đợt xét duyệt"
              className="focus:border-drive-blue dark:focus:border-drive-blue w-full border-0 border-b border-slate-300 bg-transparent px-0 pt-1 pb-1.5 text-lg font-bold tracking-tight text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:ring-0 focus:outline-none sm:text-xl lg:text-2xl dark:border-neutral-600 dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-bold tracking-tight break-words text-slate-900 sm:text-xl lg:text-2xl dark:text-neutral-100">
                {cycle.name}
              </h1>
              {!isRosterCycle &&
                cycle.eligibleUniversityYear !== null &&
                cycle.eligibleUniversityYear !== undefined && (
                  <span className="text-drive-blue inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-0.5 text-xs font-bold dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-300">
                    Năm {cycle.eligibleUniversityYear}
                  </span>
                )}
              {cycle.academicYear && (
                <span className="inline-flex items-center rounded-full border border-slate-200/80 bg-slate-100/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                  {cycle.academicYear}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Cụm trạng thái bên phải */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
          {canEditFull ? (
            <>
              {cycle.academicYear && (
                <span className="inline-flex h-8 items-center rounded-full border border-slate-200/80 bg-slate-100/80 px-3 text-xs font-semibold text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                  {cycle.academicYear}
                </span>
              )}
              <label htmlFor="cycle-status" className="sr-only">
                Trạng thái
              </label>
              <select
                id="cycle-status"
                aria-label="Trạng thái"
                value={status}
                onChange={(e) => setStatus(e.target.value as AdmissionCycleStatus)}
                className="focus:border-drive-blue focus:ring-drive-blue/20 h-8 cursor-pointer rounded-full border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs outline-none focus:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
              >
                {statusOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <CycleStatusSelector vm={vm} />
          )}
        </div>
      </div>

      {/* 2. Khối thuộc tính chi tiết đợt trong DriveSurface */}
      <DriveSurface className="p-4.5 shadow-2xs sm:p-5.5 lg:flex-1 dark:border-neutral-800 dark:bg-neutral-900/60">
        {isDraftStartPast && (
          <div className="mb-3.5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Thời gian bắt đầu dự kiến đã qua ({formatDateTime(cycle.applicationStartAt)}). Vui
              lòng cập nhật lại thời gian bắt đầu khi kích hoạt đợt.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-y-3.5 sm:grid-cols-2 sm:gap-x-12">
          {/* Chương trình áp dụng */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              Chương trình áp dụng
            </p>
            <div className="mt-1 flex items-center gap-2">
              {cycle.programId ? (
                <Link
                  href={`/dashboard/programs/${cycle.programId}`}
                  className="hover:text-drive-blue inline-flex items-center gap-1.5 text-base font-bold text-slate-900 transition-colors hover:underline sm:text-lg dark:text-neutral-100"
                >
                  <span>{formatProgramDisplayName(program, cycle.programId)}</span>
                  <ExternalLink className="size-3.5 shrink-0 text-slate-400" />
                </Link>
              ) : (
                <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                  {formatProgramDisplayName(program, cycle.programId)}
                </p>
              )}
            </div>
            {program?.code && (
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="font-mono text-xs text-slate-400 sm:text-sm dark:text-neutral-500">
                  {program.code}
                </span>
                <CopyButton value={program.code} label="Sao chép mã chương trình" />
              </div>
            )}
          </div>

          {/* Loại đợt xét duyệt */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              Loại đợt xét duyệt
            </p>
            <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
              {REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              Đợt {cycle.roundNumber}
              {isSupplementary ? ' (Bổ sung)' : ''}
            </p>
          </div>

          {/* Chỉ tiêu tuyển sinh */}
          {!isRosterCycle && (
            <div>
              <label
                htmlFor="cycle-quota"
                className="block text-xs text-slate-500 sm:text-sm dark:text-neutral-400"
              >
                Chỉ tiêu tuyển sinh
              </label>
              {canEditFull ? (
                <input
                  id="cycle-quota"
                  type="number"
                  min={1}
                  value={quota}
                  onChange={(e) => setQuota(e.target.value)}
                  placeholder="Không giới hạn"
                  className="focus:border-drive-blue mt-1.5 h-10 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                />
              ) : (
                <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                  {cycle.quota ? `${cycle.quota} sinh viên` : 'Không giới hạn'}
                </p>
              )}
            </div>
          )}

          {/* Năm đại học được xét tuyển */}
          {!isRosterCycle && (
            <div>
              <label
                htmlFor="cycle-eligible-year"
                className="block text-xs text-slate-500 sm:text-sm dark:text-neutral-400"
              >
                Năm đại học được xét tuyển
              </label>
              {canEditFull ? (
                <select
                  id="cycle-eligible-year"
                  value={eligibleUniversityYear}
                  onChange={(e) => setEligibleUniversityYear(e.target.value)}
                  className="focus:border-drive-blue mt-1.5 h-10 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                >
                  <option value="">-- Chọn Năm 1, Năm 2, Năm 3... --</option>
                  {[1, 2, 3, 4, 5, 6].map((yearOption) => (
                    <option key={yearOption} value={String(yearOption)}>
                      Năm {yearOption}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                  {cycle.eligibleUniversityYear !== null &&
                  cycle.eligibleUniversityYear !== undefined
                    ? `Năm ${cycle.eligibleUniversityYear}`
                    : 'Chưa cấu hình'}
                </p>
              )}
            </div>
          )}

          {/* Thời gian nhận hồ sơ (gộp bắt đầu & kết thúc) */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
              Thời gian nhận hồ sơ {canEditFull && <span className="text-rose-500">*</span>}
            </p>
            {canEditFull ? (
              <div className="mt-1.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cycle-start"
                    className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-neutral-400"
                  >
                    Bắt đầu
                  </label>
                  <input
                    id="cycle-start"
                    type="datetime-local"
                    value={startDate}
                    min={cycle.status === 'DRAFT' ? toLocalDatetimeString(new Date()) : undefined}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="focus:border-drive-blue h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cycle-end"
                    className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-neutral-400"
                  >
                    Kết thúc
                  </label>
                  <input
                    id="cycle-end"
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="focus:border-drive-blue h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-1">
                <div className="flex flex-wrap items-start gap-x-2.5 gap-y-1.5 tabular-nums">
                  <div>
                    <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                      {startParts.date}
                    </p>
                    {startParts.time && (
                      <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                        {startParts.time}
                      </p>
                    )}
                  </div>
                  <ArrowRight
                    aria-hidden="true"
                    className="mt-1.5 size-4 shrink-0 text-slate-400 sm:mt-2 dark:text-neutral-500"
                  />
                  <div>
                    <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                      {endParts.date}
                    </p>
                    {endParts.time && (
                      <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                        {endParts.time}
                      </p>
                    )}
                  </div>
                </div>
                {cycle.status === 'ENDED' && (
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                    Đóng lúc {formatDateTime(cycle.endedAt || cycle.applicationEndAt)}
                    {cycle.endReason &&
                      ` • ${cycle.endReason === 'DEADLINE' ? 'Hết hạn nhận hồ sơ' : 'Kết thúc thủ công'}`}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Hình thức nộp */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">Hình thức nộp</p>
            {canEditFull ? (
              <label
                htmlFor="allowPaperSubmission"
                className="mt-1.5 flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3 text-xs text-slate-700 shadow-2xs dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
              >
                <input
                  type="checkbox"
                  id="allowPaperSubmission"
                  checked={allowPaperSubmission}
                  onChange={(e) => setAllowPaperSubmission(e.target.checked)}
                  className="text-accent focus:ring-accent mt-0.5 size-4 rounded border-slate-300"
                />
                <span>
                  <strong className="font-semibold text-slate-900 dark:text-neutral-100">
                    Cho phép nộp hồ sơ giấy tại Khoa:
                  </strong>{' '}
                  Sinh viên có thể in đơn và nộp trực tiếp tại Văn phòng Khoa.
                </span>
              </label>
            ) : (
              <div className="mt-1">
                <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                  {cycle.allowPaperSubmission ? 'Trực tuyến & bản giấy' : 'Chỉ trực tuyến'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                  {cycle.allowPaperSubmission
                    ? 'Nộp trực tuyến hoặc tại Văn phòng Khoa'
                    : 'Tiếp nhận qua hệ thống'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Đường phân cách */}
        <div className="my-3.5 border-t border-slate-200/80 dark:border-neutral-800" />

        {/* Bộ tiêu chí áp dụng (đứng riêng full-width, chuẩn bị cho chọn theo danh sách) */}
        <CycleDetailCriteriaField vm={vm} />

        {/* Đường phân cách */}
        <div className="my-3.5 border-t border-slate-200/80 dark:border-neutral-800" />

        {/* Mô tả */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">Mô tả</p>
            {isEditing && cycle.status !== 'DRAFT' && (
              <span className="text-xs text-slate-400 dark:text-neutral-500">
                Đợt đang diễn ra chỉ cập nhật được mô tả
              </span>
            )}
          </div>
          {isEditing ? (
            <textarea
              id="cycle-note"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Chưa có mô tả cho đợt xét duyệt này (nhấn để nhập)..."
              className="focus:border-drive-blue focus:ring-drive-blue/15 mt-1.5 min-h-[60px] w-full resize-none rounded-xl border border-slate-300/80 bg-white px-3 py-2 text-sm leading-relaxed text-slate-700 placeholder:text-slate-400 placeholder:italic focus:ring-2 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:placeholder:text-neutral-500"
            />
          ) : (
            <p
              title={cycle.description || undefined}
              className="mt-1 line-clamp-2 text-xs leading-relaxed whitespace-pre-line text-slate-700 sm:text-sm dark:text-neutral-300"
            >
              {cycle.description || (
                <span className="text-slate-400 italic dark:text-neutral-500">
                  Chưa có mô tả cho đợt xét duyệt này.
                </span>
              )}
            </p>
          )}
        </div>
      </DriveSurface>
    </form>
  );
}
