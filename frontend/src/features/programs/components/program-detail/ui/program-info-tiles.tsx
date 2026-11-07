'use client';

import { AlertCircle, BookOpen, Building2, Clock, FileText, Hash, Layers } from 'lucide-react';

import { ProgramStatusBadge } from '@/features/programs/components/program-form-layout';

interface ProgramInfoTilesProps {
  program: any;
  activeAdmissionCycle?: any;
  proposalDetail?: any;
  proposalStatus?: string;
}

// Khối hiển thị thông tin chương trình chuẩn Google Workspace / Drive M3 (Flat Details Layout)
export function ProgramInfoTiles({
  program,
  activeAdmissionCycle,
  proposalDetail,
  proposalStatus,
}: ProgramInfoTilesProps) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      {/* 1. Header Hero chương trình */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-drive-text-main inline-flex items-center rounded-full border border-slate-200/80 bg-slate-100 px-3 py-1 font-mono text-xs font-semibold">
              {program.code}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-drive-text-main text-xs font-medium">{program.facultyName}</span>
          </div>
          <h2 className="text-drive-text-main text-2xl font-semibold tracking-tight sm:text-3xl">
            {program.name}
          </h2>
        </div>

        {/* Cụm trạng thái dạng Google M3 pill chips */}
        <div className="flex flex-wrap items-center gap-2">
          <ProgramStatusBadge
            status={program.status}
            className="h-8 rounded-full border border-emerald-300/80 bg-emerald-50 px-3.5 text-xs font-medium text-emerald-900 shadow-2xs"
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

      {/* 2. Dải thuộc tính thông tin phẳng (Flat Details - Không đóng thẻ, không dùng màu ghi xám) */}
      <div className="grid grid-cols-1 gap-6 border-b border-slate-100 pb-6 sm:grid-cols-2 lg:grid-cols-4">
        {/* Khoa / Đơn vị */}
        <div className="space-y-1">
          <div className="text-drive-text-muted flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase">
            <Building2 className="text-drive-text-subtle size-3.5" />
            <span>Khoa / Đơn vị</span>
          </div>
          <p className="text-drive-text-main text-sm font-semibold">{program.facultyName}</p>
          {program.facultyCode && (
            <p className="text-drive-text-subtle font-mono text-xs">
              Mã đơn vị: {program.facultyCode}
            </p>
          )}
        </div>

        {/* Ngành áp dụng */}
        <div className="space-y-1">
          <div className="text-drive-text-muted flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase">
            <BookOpen className="text-drive-text-subtle size-3.5" />
            <span>Ngành áp dụng</span>
          </div>
          <p className="text-drive-text-main text-sm font-semibold">{program.majorName}</p>
          {program.majorCode && (
            <p className="text-drive-text-subtle font-mono text-xs">
              Mã ngành: {program.majorCode}
            </p>
          )}
        </div>

        {/* Khóa áp dụng */}
        <div className="space-y-1">
          <div className="text-drive-text-muted flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase">
            <Layers className="text-drive-text-subtle size-3.5" />
            <span>Khóa áp dụng</span>
          </div>
          <p className="text-drive-text-main text-sm font-semibold">
            Khóa {program.entryCohortCode || program.entryCohortNumber || '—'}
          </p>
          <p className="text-drive-text-subtle text-xs">Sinh viên chính thức</p>
        </div>

        {/* Mã chương trình */}
        <div className="space-y-1">
          <div className="text-drive-text-muted flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase">
            <Hash className="text-drive-text-subtle size-3.5" />
            <span>Mã chương trình</span>
          </div>
          <p className="text-drive-text-main font-mono text-sm font-semibold">{program.code}</p>
          <p className="text-drive-text-subtle text-xs">Mã định danh hệ thống</p>
        </div>
      </div>

      {/* 3. Mô tả chương trình (Phẳng, thanh lịch chuẩn Drive Details) */}
      <div className="space-y-1.5">
        <div className="text-drive-text-muted flex items-center gap-1.5 text-[11px] font-medium tracking-wide uppercase">
          <FileText className="text-drive-text-subtle size-3.5" />
          <span>Mô tả chương trình</span>
        </div>
        <div className="text-drive-text-main text-sm leading-relaxed whitespace-pre-line">
          {program.description || (
            <span className="text-slate-400 italic">Chưa có mô tả cho chương trình này.</span>
          )}
        </div>
      </div>
    </div>
  );
}
