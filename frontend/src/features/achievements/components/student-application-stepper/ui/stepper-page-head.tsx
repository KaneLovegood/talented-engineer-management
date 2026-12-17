'use client';

import { AlertCircle, AlertTriangle, CalendarRange } from 'lucide-react';
import type { ReactNode } from 'react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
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
// student-application-stepper.tsx.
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
        title={cycle.name}
        badge={isIntakePaused ? <IntakePausedBadge /> : undefined}
        subtitle={
          isViewingSubmitted ? (
            <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/90 px-2.5 py-1 text-xs text-emerald-800 sm:rounded-full dark:border-emerald-700/60 dark:bg-emerald-950/60 dark:text-emerald-200">
              <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span>
                Ngày nộp:{' '}
                <strong className="font-semibold text-emerald-950 dark:text-emerald-50">
                  {submissionDate
                    ? new Intl.DateTimeFormat('vi-VN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(submissionDate))
                    : '—'}
                </strong>
              </span>
            </div>
          ) : (
            <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-100/80 px-2.5 py-1 text-xs text-slate-600 sm:rounded-full">
              <CalendarRange className="size-3.5 shrink-0 text-slate-500" />
              <span className="leading-tight">
                <span>Thời gian nhận hồ sơ: </span>
                <strong className="font-semibold text-slate-800">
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
            </div>
          )
        }
        actions={actions}
      />

      {blockedReasonCode && blockedReasonMessage(blockedReasonCode) && (
        <DismissibleNotice
          role="alert"
          dismissKey={blockedReasonCode}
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
        </DismissibleNotice>
      )}
      {requiresCriteriaResubmission && !cycleClosed && (
        <DismissibleNotice
          role="alert"
          dismissKey={cycle?.id}
          className="mb-6 rounded-xl border border-orange-300 bg-orange-50 p-4 text-orange-950 shadow-xs dark:border-orange-500/40 dark:bg-orange-950/40 dark:text-orange-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-orange-600 dark:text-orange-400" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-orange-900 dark:text-orange-100">
                Bộ tiêu chí xét tuyển của đợt này đã được cập nhật
              </h4>
              <p className="text-xs leading-relaxed text-orange-800 dark:text-orange-200/90">
                Ban chủ nhiệm đã thay đổi phiên bản tiêu chí đánh giá cho đợt xét tuyển này. Vui
                lòng kiểm tra lại đơn đăng ký và lựa chọn lại các thành tích / minh chứng phù hợp
                theo bộ tiêu chí mới để nộp lại hồ sơ xét tuyển.
              </p>
            </div>
          </div>
        </DismissibleNotice>
      )}
    </>
  );
}
