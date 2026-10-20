'use client';

import { AlertCircle, Clock, GraduationCap } from 'lucide-react';

import { BackButton } from '@/components/ui/back-button';
import { ProgramStatusBadge } from '@/features/programs/components/program-form-layout';

interface ProgramDetailHeaderProps {
  activeAdmissionCycle: any;
  isEditing: boolean;
  program: any;
  proposalDetail: any;
  proposalStatus: string;
  talentedEngineerYear: string;
  onTalentedEngineerYearChange: (value: string) => void;
  onFormErrorClear: () => void;
}

// Tiêu đề trang + huy hiệu trạng thái/phê duyệt, tách từ program-detail-view.tsx.
export function ProgramDetailHeader({
  activeAdmissionCycle,
  isEditing,
  onFormErrorClear,
  onTalentedEngineerYearChange,
  program,
  proposalDetail,
  proposalStatus,
  talentedEngineerYear,
}: ProgramDetailHeaderProps) {
  return (
    <div className="flex items-center gap-2.5">
      {!isEditing && (
        <BackButton fallbackUrl="/dashboard/programs" title="Quay lại danh sách chương trình" />
      )}
      <div className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
        <GraduationCap className="size-4" />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-base font-bold text-slate-900 sm:text-lg">
            {isEditing ? 'Chỉnh sửa chương trình' : program.name}
          </h1>
          <ProgramStatusBadge status={program.status} />
          {isEditing ? (
            <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100/80 px-2 py-0.5 text-xs font-semibold text-slate-700">
              <span>Năm KSTN:</span>
              <input
                type="number"
                min="1"
                max="10"
                value={talentedEngineerYear}
                onChange={(e) => {
                  onTalentedEngineerYearChange(e.target.value);
                  onFormErrorClear();
                }}
                className="text-accent focus:border-accent h-5 w-10 rounded border border-slate-300 bg-white px-1 text-center font-mono text-xs font-bold outline-none"
                aria-label="Năm KSTN"
              />
            </div>
          ) : null}
          {/* Trạng thái xét tuyển của toàn chương trình */}
          {!isEditing && activeAdmissionCycle && proposalDetail && (
            <>
              {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  <Clock className="size-3 text-amber-600" />
                  <span>Chờ PĐT thẩm định</span>
                </span>
              )}
              {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  <Clock className="size-3 text-amber-600" />
                  <span>Chờ BGH phê duyệt</span>
                </span>
              )}
              {proposalStatus === 'REJECTED' && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  <AlertCircle className="size-3 text-rose-600" />
                  <span>Yêu cầu điều chỉnh</span>
                </span>
              )}
              {proposalStatus === 'DRAFT' && (
                <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                  <Clock className="size-3 text-blue-600" />
                  <span>Đang tuyển sinh</span>
                </span>
              )}
            </>
          )}
        </div>
        <p className="text-xs text-slate-500">
          {program.code} · Khoa {program.facultyName || program.majorName || 'KSTN'} · Năm KSTN:{' '}
          {program.talentedEngineerYear ?? 1}
        </p>
      </div>
    </div>
  );
}
