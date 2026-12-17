'use client';

import { ArrowRight, CloudCheck } from 'lucide-react';
import React from 'react';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import {
  scrollToStepperTop,
  STEP_LABEL_BY_ID,
  STEP_LABELS,
  STEP_NUMBER_BY_ID,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import type { ApplicationStep } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';

interface StepperDraftBannerProps {
  application: any;
  lastSavedAt: string | null;
  onResumeStep: (step: ApplicationStep) => void;
  step: ApplicationStep;
}

/**
 * Banner thông báo trạng thái bản nháp hồ sơ theo phong cách Google UI (Material 3 Callout).
 */
export function StepperDraftBanner({
  application,
  lastSavedAt,
  onResumeStep,
  step,
}: StepperDraftBannerProps) {
  const currentStepName = application.currentStepId
    ? (STEP_LABEL_BY_ID[application.currentStepId] ?? STEP_LABELS[step - 1])
    : STEP_LABELS[step - 1];

  const formattedSavedTime = lastSavedAt
    ? (() => {
        const d = new Date(lastSavedAt);
        const time = new Intl.DateTimeFormat('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }).format(d);
        const date = new Intl.DateTimeFormat('vi-VN', {
          day: '2-digit',
          month: '2-digit',
        }).format(d);
        return `${time}, ${date}`;
      })()
    : null;

  const canResumeOtherStep =
    application.currentStepId &&
    STEP_NUMBER_BY_ID[application.currentStepId] &&
    STEP_NUMBER_BY_ID[application.currentStepId] !== step;

  const targetStepNumber = application.currentStepId
    ? STEP_NUMBER_BY_ID[application.currentStepId]
    : null;

  return (
    <DismissibleNotice
      role="region"
      aria-label="Thông tin bản nháp hồ sơ"
      dismissKey={`${application?.id ?? 'draft'}:${step}`}
      className="flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/50 p-3.5 shadow-2xs transition-all sm:flex-row sm:items-center sm:justify-between sm:p-4"
    >
      <div className="flex items-start gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-100/80 text-blue-600 sm:size-10">
          <CloudCheck className="size-4.5 sm:size-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm leading-tight font-semibold text-slate-900">
              <span className="hidden sm:inline">Bản nháp hồ sơ Kỹ sư tài năng</span>
              <span className="sm:hidden">Hồ sơ Kỹ sư tài năng</span>
            </h4>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200/80 bg-blue-100/70 px-2 py-0.5 text-[11px] font-medium text-blue-700">
              <span className="size-1.5 rounded-full bg-blue-600" />
              Đang thực hiện
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
            <span>
              Đang làm tới:{' '}
              <strong className="font-semibold text-slate-800">{currentStepName}</strong>
            </span>
            {formattedSavedTime && (
              <span className="text-slate-400" aria-hidden="true">
                •
              </span>
            )}
            {formattedSavedTime && (
              <span className="whitespace-nowrap text-slate-500">
                Lưu lần cuối:{' '}
                <strong className="font-semibold text-slate-700">{formattedSavedTime}</strong>
              </span>
            )}
          </div>
        </div>
      </div>

      {canResumeOtherStep && targetStepNumber && (
        <button
          type="button"
          onClick={() => {
            onResumeStep(targetStepNumber);
            scrollToStepperTop();
          }}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-blue-300 bg-white px-3.5 py-1.5 text-xs font-medium text-blue-700 shadow-2xs transition hover:border-blue-400 hover:bg-blue-50 active:scale-95"
        >
          <span>
            Tiếp tục bước {targetStepNumber} ({STEP_LABEL_BY_ID[application.currentStepId]})
          </span>
          <ArrowRight className="size-3.5" />
        </button>
      )}
    </DismissibleNotice>
  );
}
