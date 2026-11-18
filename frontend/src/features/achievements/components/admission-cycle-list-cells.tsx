import React from 'react';

import { Button } from '@/components/ui/button';
import type { deriveStudentApplicationState } from '@/features/achievements/lib/student-application-state';
import type { StudentApplication } from '@/features/achievements/types/achievement.types';

export interface AdmissionCycleStatusCellProps {
  app: StudentApplication | null;
  compact?: boolean;
  cycleType?: string;
  hasDraft: boolean;
  isExpired: boolean;
  isIntakePaused: boolean;
  isRejected: boolean;
  isSubmitted: boolean;
  viewState: ReturnType<typeof deriveStudentApplicationState>;
}

export function AdmissionCycleStatusCell({
  app,
  compact = false,
  cycleType,
  hasDraft,
  isExpired,
  isIntakePaused,
  isRejected,
  isSubmitted,
  viewState,
}: AdmissionCycleStatusCellProps) {
  const badgeTextSize = compact ? 'text-[10px] py-0.5' : 'text-[11px] py-0.5';

  if (hasDraft) {
    return (
      <div className={`inline-flex flex-col items-center gap-0.5 ${compact ? 'items-end' : ''}`}>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 font-semibold text-amber-700 ${badgeTextSize}`}
        >
          <span className="size-1.5 rounded-full bg-amber-500" />
          Bản nháp
        </span>
        {app?.lastSavedAt && (
          <span className="text-[10px] text-slate-500">
            Lưu:{' '}
            {new Intl.DateTimeFormat('vi-VN', {
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
              month: '2-digit',
            }).format(new Date(app.lastSavedAt))}
          </span>
        )}
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className={`inline-flex flex-col items-center gap-0.5 ${compact ? 'items-end' : ''}`}>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 font-semibold ${viewState.statusPresentation.badgeClassName} ${badgeTextSize}`}
        >
          <span className={`size-1.5 rounded-full ${viewState.statusPresentation.dotClassName}`} />
          {viewState.statusPresentation.label}
        </span>
        {app?.submittedAt && (
          <span className="text-[10px] text-slate-500">
            Nộp:{' '}
            {new Intl.DateTimeFormat('vi-VN', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            }).format(new Date(app.submittedAt))}
          </span>
        )}
      </div>
    );
  }

  if (isRejected) {
    const rejectedLabel =
      viewState.canEdit || viewState.canReapply
        ? 'Cần chỉnh sửa'
        : cycleType === 'PROMOTION'
          ? 'Chưa lên lớp'
          : cycleType === 'COMPLETION'
            ? 'Chưa hoàn thành'
            : 'Không đạt';
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 font-semibold text-rose-700 ${badgeTextSize}`}
      >
        <span className="size-1.5 rounded-full bg-rose-500" />
        {rejectedLabel}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 font-medium text-slate-600 ${badgeTextSize}`}
    >
      <span className="size-1.5 rounded-full bg-slate-400" />
      {isExpired ? 'Đã kết thúc' : isIntakePaused ? 'Tạm dừng' : 'Chưa nộp'}
    </span>
  );
}

export interface AdmissionCycleActionCellProps {
  canEdit: boolean;
  cycleType?: string;
  hasDraft: boolean;
  isRejected: boolean;
  isSubmitted: boolean;
  landsDirectlyInForm: boolean;
  onActionClick?: () => void;
}

export function AdmissionCycleActionCell({
  canEdit,
  cycleType,
  hasDraft,
  isRejected,
  isSubmitted,
  landsDirectlyInForm,
  onActionClick,
}: AdmissionCycleActionCellProps) {
  if (hasDraft) {
    return (
      <Button
        type="button"
        size="sm"
        onClick={onActionClick}
        className="bg-accent hover:bg-accent-strong cursor-pointer text-white shadow-2xs"
      >
        Tiếp tục hồ sơ
      </Button>
    );
  }

  if (isSubmitted) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onActionClick}
        className="cursor-pointer border-slate-300 shadow-2xs hover:bg-slate-50"
      >
        Xem hồ sơ
      </Button>
    );
  }

  if (isRejected) {
    return (
      <Button
        type="button"
        size="sm"
        onClick={onActionClick}
        className="bg-accent hover:bg-accent-strong cursor-pointer text-white shadow-2xs"
      >
        {canEdit ? 'Chỉnh sửa hồ sơ' : 'Xem chi tiết'}
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      onClick={onActionClick}
      className={
        cycleType === 'PROMOTION'
          ? 'cursor-pointer bg-red-600 text-white shadow-2xs hover:bg-red-700'
          : 'bg-accent hover:bg-accent-strong cursor-pointer text-white shadow-2xs'
      }
    >
      {cycleType === 'PROMOTION' ? 'Nộp hồ sơ' : landsDirectlyInForm ? 'Nộp hồ sơ' : 'Xem tiêu chí'}
    </Button>
  );
}
