'use client';

import { AlertCircle, Clock } from 'lucide-react';

import { CopyButton } from '@/components/ui/copy-button';
import { DriveSurface } from '@/components/ui/drive-surface';
import { ProgramStatusSelector } from '@/features/programs/components/program-detail/ui/program-status-selector';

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

// Khối hiển thị thông tin chương trình chuẩn Google Workspace / Drive M3
export function ProgramInfoTiles({
  program,
  activeAdmissionCycle,
  canEditProgram,
  onStatusChange,
  proposalDetail,
  proposalStatus,
  statusPending,
}: ProgramInfoTilesProps) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* 1. Header Hero chương trình chuẩn Drive M3 */}
      <div className="flex flex-col gap-3.5 border-b border-slate-200/70 pb-5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight break-words text-slate-900 sm:text-2xl lg:text-3xl">
            {program.name}
          </h1>
          <span className="text-drive-blue inline-flex items-center rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-0.5 text-xs font-bold">
            Năm {program.talentedEngineerYear ?? 1}
          </span>
        </div>

        {/* Cụm trạng thái dạng Google M3 Tonal Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <ProgramStatusSelector
            status={program.status}
            canEditProgram={canEditProgram}
            onStatusChange={onStatusChange}
            statusPending={statusPending}
          />
          {activeAdmissionCycle && proposalDetail && (
            <>
              {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                <span className="bg-drive-yellow-container text-drive-yellow-on-container inline-flex h-8 items-center gap-1.5 rounded-full border border-amber-300/80 px-3.5 text-xs font-medium">
                  <Clock className="text-drive-yellow-on-container size-3.5" />
                  <span>Chờ PĐT duyệt</span>
                </span>
              )}
              {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                <span className="border-drive-blue/30 bg-drive-blue-container/60 text-drive-blue-on-container inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium">
                  <Clock className="text-drive-blue size-3.5" />
                  <span>Chờ BGH phê duyệt</span>
                </span>
              )}
              {proposalStatus === 'REJECTED' && (
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3.5 text-xs font-medium text-rose-900">
                  <AlertCircle className="size-3.5 text-rose-700" />
                  <span>Yêu cầu điều chỉnh</span>
                </span>
              )}
              {proposalStatus === 'DRAFT' && (
                <span className="border-drive-blue/20 bg-drive-blue-container/40 text-drive-blue-on-container inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium">
                  <Clock className="text-drive-blue size-3.5" />
                  <span>Đang tuyển sinh</span>
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* 2. Khối thông tin chi tiết chương trình */}
      <DriveSurface className="p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-12">
          {/* Khoa */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">Khoa</p>
            <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
              {program.facultyName?.replace(/^Khoa\s+/i, '') || program.facultyName || '—'}
            </p>
            {program.facultyCode && (
              <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm dark:text-slate-500">
                {program.facultyCode}
              </p>
            )}
          </div>

          {/* Ngành */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">Ngành</p>
            <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
              {program.majorName || '—'}
            </p>
            {program.majorCode && (
              <p className="mt-0.5 font-mono text-xs text-slate-400 sm:text-sm dark:text-slate-500">
                {program.majorCode}
              </p>
            )}
          </div>

          {/* Khóa tuyển sinh */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">Khóa tuyển sinh</p>
            <p className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
              {formatCohortDisplay(program.entryCohortCode, program.entryCohortNumber)}
            </p>
          </div>

          {/* Mã chương trình */}
          <div>
            <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">Mã chương trình</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-mono text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                {program.code}
              </span>
              <CopyButton value={program.code} label="Sao chép mã chương trình" />
            </div>
          </div>
        </div>

        {/* Đường phân cách */}
        <div className="my-6 border-t border-slate-200/80 dark:border-slate-800" />

        {/* Mô tả */}
        <div>
          <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">Mô tả</p>
          <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-300">
            {program.description || (
              <span className="text-slate-400 italic dark:text-slate-500">
                Chưa có mô tả cho chương trình này.
              </span>
            )}
          </p>
        </div>
      </DriveSurface>
    </div>
  );
}
