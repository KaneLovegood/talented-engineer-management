'use client';

import { AlertCircle, BookOpen, Building2, Clock, FileText, Hash, Layers } from 'lucide-react';

import { CopyButton } from '@/components/ui/copy-button';
import { AttributeCard, DriveSurface, IconTile } from '@/components/ui/drive-surface';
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

      {/* 2. Container thuộc tính thông tin chuẩn Google Drive Details Box */}
      <DriveSurface>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Khoa */}
          <AttributeCard>
            <div className="flex items-start gap-3">
              <IconTile>
                <Building2 className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Khoa
                </p>
                <p
                  className="mt-0.5 line-clamp-1 text-sm font-bold text-slate-900"
                  title={program.facultyName}
                >
                  {program.facultyName?.replace(/^Khoa\s+/i, '') || program.facultyName}
                </p>
              </div>
            </div>
            {program.facultyCode && (
              <p className="mt-2 text-right font-mono text-xs text-slate-400">
                Mã: {program.facultyCode}
              </p>
            )}
          </AttributeCard>

          {/* Ngành */}
          <AttributeCard>
            <div className="flex items-start gap-3">
              <IconTile>
                <BookOpen className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Ngành
                </p>
                <p
                  className="mt-0.5 line-clamp-1 text-sm font-bold text-slate-900"
                  title={program.majorName}
                >
                  {program.majorName}
                </p>
              </div>
            </div>
            {program.majorCode && (
              <p className="mt-2 text-right font-mono text-xs text-slate-400">
                Mã: {program.majorCode}
              </p>
            )}
          </AttributeCard>

          {/* Khóa */}
          <AttributeCard>
            <div className="flex items-start gap-3">
              <IconTile>
                <Layers className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Khóa
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {formatCohortDisplay(program.entryCohortCode, program.entryCohortNumber)}
                </p>
              </div>
            </div>
          </AttributeCard>

          {/* Mã chương trình */}
          <AttributeCard>
            <div className="flex items-start gap-3">
              <IconTile>
                <Hash className="size-4.5" />
              </IconTile>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Mã chương trình
                </p>
                <div className="mt-0.5 flex items-center justify-between gap-1">
                  <span className="font-mono text-sm font-bold text-slate-900">{program.code}</span>
                  <CopyButton value={program.code} />
                </div>
              </div>
            </div>
          </AttributeCard>
        </div>

        {/* 3. Mô tả chương trình (Google Drive Note container) */}
        <div className="mt-4 rounded-xl border border-slate-200/60 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-2 text-slate-500">
            <FileText className="size-4 text-slate-400" />
            <span className="text-[11px] font-semibold tracking-wider uppercase">Mô tả</span>
          </div>
          <div className="mt-2 text-sm leading-relaxed whitespace-pre-line text-slate-700">
            {program.description || (
              <span className="text-slate-400 italic">Chưa có mô tả cho chương trình này.</span>
            )}
          </div>
        </div>
      </DriveSurface>
    </div>
  );
}
