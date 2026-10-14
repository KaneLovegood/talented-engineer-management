'use client';

import { AlertCircle, AlertTriangle, Calendar, CalendarRange, Clock } from 'lucide-react';
import type { ReactNode } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { blockedReasonMessage } from '@/features/achievements/lib/student-application-state';
import { IntakePausedBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';

interface StepperPageHeadProps {
  actions: ReactNode;
  backButton?: ReactNode;
  blockedReasonCode: string | null;
  cycle: any;
  cycleClosed: boolean;
  isIntakePaused: boolean;
  isViewingSubmitted: boolean;
  requiresCriteriaResubmission: boolean;
  submissionDate?: string | null;
}

// PageHeader + banner chặn nộp / cập nhật tiêu chí, tách từ
// student-application-stepper.tsx (không đổi UI).
export function StepperPageHead({
  actions,
  backButton,
  blockedReasonCode,
  cycle,
  cycleClosed,
  isIntakePaused,
  isViewingSubmitted,
  requiresCriteriaResubmission,
  submissionDate,
}: StepperPageHeadProps) {
  return (
    <>
      <PageHeader
        backButton={backButton}
        icon={CalendarRange}
        title={cycle.name}
        badge={isIntakePaused ? <IntakePausedBadge /> : undefined}
        subtitle={
          isViewingSubmitted ? (
            <span className="flex items-center gap-1.5">
              <Calendar className="size-3.5 text-slate-400" />
              <span>
                Ngày nộp:{' '}
                <strong className="text-slate-700">
                  {submissionDate
                    ? new Intl.DateTimeFormat('vi-VN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(submissionDate))
                    : '—'}
                </strong>
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-slate-400" />
              <span>
                Thời gian nhận hồ sơ:{' '}
                <strong className="text-slate-700">
                  {new Intl.DateTimeFormat('vi-VN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(cycle.applicationStartAt))}{' '}
                  —{' '}
                  {new Intl.DateTimeFormat('vi-VN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(cycle.applicationEndAt))}
                </strong>
              </span>
            </span>
          )
        }
        actions={actions}
      />

      {blockedReasonCode && blockedReasonMessage(blockedReasonCode) && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-slate-300 bg-slate-100 p-4 text-slate-800 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-slate-500" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900">Không thể nộp hồ sơ đợt này</h4>
              <p className="text-xs leading-relaxed text-slate-700">
                {blockedReasonMessage(blockedReasonCode)}
              </p>
            </div>
          </div>
        </div>
      )}
      {requiresCriteriaResubmission && !cycleClosed && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-orange-300 bg-orange-50 p-4 text-orange-950 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-orange-600" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-orange-900">
                Bộ tiêu chí xét tuyển của đợt này đã được cập nhật
              </h4>
              <p className="text-xs leading-relaxed text-orange-800">
                Ban chủ nhiệm đã thay đổi phiên bản tiêu chí đánh giá cho đợt xét tuyển này. Vui
                lòng kiểm tra lại đơn đăng ký và lựa chọn lại các thành tích / minh chứng phù hợp
                theo bộ tiêu chí mới để nộp lại hồ sơ xét tuyển.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
