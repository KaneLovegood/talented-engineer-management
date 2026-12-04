'use client';

import { CopyButton } from '@/components/ui/copy-button';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import { ProgramStatusSelector } from '@/features/programs/components/program-detail/ui/program-status-selector';
import { cn } from '@/lib/utils';

interface ProgramInfoTilesProps {
  program: any;
  activeAdmissionCycle?: any;
  canEditProgram?: boolean;
  onStatusChange?: (status: 'ACTIVE' | 'INACTIVE') => void;
  proposalDetail?: any;
  proposalStatus?: string;
  statusPending?: boolean;
}

function formatCohortDisplay(code?: string | null, number?: number | string | null): string {
  const raw = (code || (number ? `K${number}` : '') || '').trim();
  if (!raw) {
    return '—';
  }
  const cleaned = raw.replace(/^(Khóa|Khoá)\s+/i, '');
  return /^\d+$/.test(cleaned)
    ? `K${cleaned}`
    : cleaned.startsWith('k') || cleaned.startsWith('K')
      ? cleaned.toUpperCase()
      : `K${cleaned}`;
}

function getProposalStatusChip(proposalStatus?: string, options?: { isPublished?: boolean }) {
  switch (proposalStatus) {
    case 'SUBMITTED_TO_ACADEMIC_AFFAIRS':
      return {
        label: 'Chờ Phòng Đào tạo duyệt',
        badgeClass: 'bg-amber-50 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
      };
    case 'WAITING_ACADEMIC_AFFAIRS_RETURN':
      return {
        label: 'Chờ Phòng Đào tạo trả kết quả',
        badgeClass: 'bg-purple-50 text-purple-900 dark:bg-purple-900/40 dark:text-purple-200',
        dotClass: 'bg-purple-600 dark:bg-purple-400',
      };
    case 'SUBMITTED_TO_RECTOR':
      return {
        label: 'Chờ duyệt danh sách lớp',
        badgeClass: 'bg-drive-blue-container/70 text-drive-blue-on-container',
        dotClass: 'bg-drive-blue',
      };
    case 'APPROVED_BY_RECTOR':
      return {
        label: options?.isPublished ? 'Đã công bố danh sách' : 'Đã phê duyệt danh sách',
        badgeClass:
          'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
        dotClass: 'bg-emerald-600 dark:bg-emerald-400',
      };
    case 'REJECTED':
      return {
        label: 'Cần điều chỉnh danh sách',
        badgeClass: 'bg-rose-100/80 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200',
        dotClass: 'bg-rose-600 dark:bg-rose-400',
      };
    case 'DRAFT':
      return {
        label: 'Đang tuyển sinh',
        badgeClass: 'bg-drive-blue-container/50 text-drive-blue-on-container',
        dotClass: 'bg-drive-blue',
      };
    default:
      return null;
  }
}

// Khối hiển thị thông tin chương trình theo F-pattern Google Workspace / Drive M3 (không khung viền)
export function ProgramInfoTiles({
  program,
  activeAdmissionCycle,
  canEditProgram,
  onStatusChange,
  proposalDetail,
  proposalStatus,
  statusPending,
}: ProgramInfoTilesProps) {
  const statusChip =
    activeAdmissionCycle && proposalDetail
      ? getProposalStatusChip(proposalStatus, {
          isPublished: Boolean(proposalDetail?.proposal?.publishedAt),
        })
      : null;

  return (
    <div className="flex flex-1 flex-col gap-5">
      {/* 1. Header Hero chương trình chuẩn Drive M3 */}
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg font-bold tracking-tight break-words text-slate-900 sm:text-xl lg:text-2xl dark:text-neutral-100">
            {program.name}
          </h1>
          <span className="text-drive-blue inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-0.5 text-xs font-bold dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-200">
            Năm {program.talentedEngineerYear ?? 1}
          </span>
        </div>

        {/* Cụm trạng thái dạng Google M3 Tonal Chips (dùng status dot thay icon trang trí) */}
        <div className="flex flex-wrap items-center gap-2">
          <ProgramStatusSelector
            status={program.status}
            canEditProgram={canEditProgram}
            onStatusChange={onStatusChange}
            statusPending={statusPending}
          />
          {statusChip ? (
            <span
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold',
                statusChip.badgeClass,
              )}
            >
              <span
                aria-hidden="true"
                className={cn('size-2 shrink-0 rounded-full', statusChip.dotClass)}
              />
              <span>{statusChip.label}</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* 2. Khối thông tin chi tiết chương trình dạng hairline F-pattern bands (không viền ngoài) */}
      <div>
        <CycleFormBand title="Thông tin chung" caption="Đơn vị quản lý & mã chương trình">
          <div className="bg-drive-card/60 rounded-2xl p-4 sm:p-5 dark:bg-neutral-800/60">
            <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
              {/* Khoa */}
              <div>
                <dt className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">Khoa</dt>
                <dd className="mt-1">
                  <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                    {program.facultyName?.replace(/^Khoa\s+/i, '') || program.facultyName || '—'}
                  </p>
                  {program.facultyCode ? (
                    <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm dark:text-neutral-500">
                      {program.facultyCode}
                    </p>
                  ) : null}
                </dd>
              </div>

              {/* Ngành */}
              <div>
                <dt className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">Ngành</dt>
                <dd className="mt-1">
                  <p className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                    {program.majorName || '—'}
                  </p>
                  {program.majorCode ? (
                    <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm dark:text-neutral-500">
                      {program.majorCode}
                    </p>
                  ) : null}
                </dd>
              </div>

              {/* Khóa tuyển sinh */}
              <div>
                <dt className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                  Khóa tuyển sinh
                </dt>
                <dd className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                  {formatCohortDisplay(program.entryCohortCode, program.entryCohortNumber)}
                </dd>
              </div>

              {/* Mã chương trình */}
              <div>
                <dt className="text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                  Mã chương trình
                </dt>
                <dd className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100">
                    {program.code}
                  </span>
                  <CopyButton value={program.code} label="Sao chép mã chương trình" />
                </dd>
              </div>
            </dl>
          </div>
        </CycleFormBand>

        <CycleFormBand title="Mô tả" caption="Mục tiêu & định hướng đào tạo">
          <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-neutral-300">
            {program.description || (
              <span className="text-slate-400 italic dark:text-neutral-500">
                Chưa có mô tả cho chương trình này.
              </span>
            )}
          </p>
        </CycleFormBand>
      </div>
    </div>
  );
}
