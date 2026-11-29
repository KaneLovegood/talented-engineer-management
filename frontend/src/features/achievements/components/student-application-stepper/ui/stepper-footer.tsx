'use client';

import { ArrowLeft, ArrowRight, LoaderCircle, Save, Send, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { scrollToStepperTop } from '@/features/achievements/components/student-application-stepper/lib/stepper-constants';
import type { ApplicationStep } from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import { GoogleNextStepTooltip } from '@/features/achievements/components/student-application-stepper/ui/criteria-next-step-tooltip';
import type { ActiveCycleCriterion } from '@/features/achievements/types/achievement.types';

interface StepperFooterProps {
  busy: boolean;
  editingSubmitted: boolean;
  isSubmitting: boolean;
  isSupplementMode: boolean;
  isViewingSubmitted: boolean;
  lastSavedAt: string | null;
  missingMandatoryCriteria?: Array<Pick<ActiveCycleCriterion, 'code' | 'name'>>;
  onNext: () => void;
  onSave: () => void;
  onSelectStep: (step: ApplicationStep) => void;
  onSubmit: () => void;
  onWithdrawClick: () => void;
  readOnly: boolean;
  requiresCriteriaResubmission: boolean;
  savePending: boolean;
  step: ApplicationStep;
  submitDisabled: boolean;
  withdrawPending: boolean;
}

/**
 * Footer điều hướng stepper (Quay lại / Lưu nháp / Hủy bản nháp / Tiếp tục / Nộp hồ sơ)
 * Tinh chỉnh theo ngôn ngữ Google Material Design 3 (Pill buttons, phân tầng thị giác rõ ràng).
 */
export function StepperFooter({
  busy,
  editingSubmitted,
  isSubmitting,
  isSupplementMode,
  isViewingSubmitted,
  lastSavedAt,
  missingMandatoryCriteria,
  onNext,
  onSave,
  onSelectStep,
  onSubmit,
  onWithdrawClick,
  readOnly,
  requiresCriteriaResubmission,
  savePending,
  step,
  submitDisabled,
  withdrawPending,
}: StepperFooterProps) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHost(document.querySelector('[data-application-stepper]')?.closest('main') ?? null);
  }, []);

  if (isViewingSubmitted && !editingSubmitted) {
    return null;
  }
  if (readOnly && step >= 4) {
    return null;
  }
  const formattedSavedTime = lastSavedAt
    ? new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      }).format(new Date(lastSavedAt))
    : null;

  if (!host) {
    return null;
  }

  return createPortal(
    <>
      {/* Desktop & Tablet Bottom Navigation Bar */}
      <footer
        data-application-footer=""
        aria-label="Thanh điều hướng thao tác hồ sơ"
        className="bg-drive-surface/95 lg:bg-drive-surface fixed inset-x-0 bottom-0 z-30 hidden shrink-0 backdrop-blur-md md:block lg:static lg:z-auto lg:backdrop-blur-none"
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Navigation back & Autosave status indicator */}
          <div className="flex min-w-0 items-center gap-3">
            {!readOnly && step > 1 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  onSelectStep((step - 1) as ApplicationStep);
                  scrollToStepperTop();
                }}
                disabled={busy}
                className="h-10 gap-1.5 rounded-full px-4 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:text-sm"
              >
                <ArrowLeft className="size-4" />
                <span>Quay lại</span>
              </Button>
            ) : (
              <div />
            )}

            {!readOnly && (lastSavedAt || savePending) && (
              <div className="flex items-center gap-2 select-none">
                {savePending ? (
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <LoaderCircle className="size-3.5 animate-spin text-slate-400" />
                    <span>Đang lưu bản nháp...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <span className="size-1.5 rounded-full bg-emerald-500" />
                    <span>Đã lưu nháp lúc {formattedSavedTime}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Actions hierarchy (Tertiary -> Secondary -> Primary) */}
          <div className="flex shrink-0 items-center gap-2.5">
            {!readOnly && (
              <>
                {/* Tertiary Action: Discard Draft */}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onWithdrawClick}
                  disabled={busy || withdrawPending}
                  className="group h-10 gap-1.5 rounded-full px-3.5 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 sm:text-sm"
                  title="Hủy toàn bộ bản nháp này"
                >
                  {withdrawPending ? (
                    <LoaderCircle className="size-4 animate-spin text-rose-500" />
                  ) : (
                    <Trash2 className="size-4 text-slate-400 transition-colors group-hover:text-rose-500" />
                  )}
                  <span>Hủy bản nháp</span>
                </Button>

                {/* Secondary Action: Save Draft (same text-button style as Discard) */}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onSave}
                  disabled={savePending || busy}
                  className="h-10 gap-1.5 rounded-full px-3.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-slate-400/30 sm:text-sm"
                >
                  {savePending ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  <span>Lưu nháp</span>
                </Button>
              </>
            )}

            {/* Primary Action: Continue or Submit */}
            {step < 4 ? (
              <GoogleNextStepTooltip
                missingCriteria={step === 2 ? (missingMandatoryCriteria ?? []) : []}
                side="top"
              >
                <span className="inline-block">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={onNext}
                    disabled={busy}
                    className="h-10 gap-1.5 rounded-full px-3.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-slate-400/30 sm:text-sm"
                  >
                    <span>Tiếp tục</span>
                    <ArrowRight className="size-4" />
                  </Button>
                </span>
              </GoogleNextStepTooltip>
            ) : !readOnly ? (
              <Button
                type="button"
                variant="ghost"
                disabled={submitDisabled}
                onClick={onSubmit}
                className="h-10 gap-1.5 rounded-full px-3.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-slate-400/30 sm:text-sm"
              >
                {isSubmitting ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
                <span>
                  {editingSubmitted
                    ? 'Nộp lại hồ sơ'
                    : requiresCriteriaResubmission
                      ? 'Nộp lại hồ sơ theo tiêu chí mới'
                      : isSupplementMode
                        ? 'Nộp lại hồ sơ bổ sung'
                        : 'Nộp hồ sơ xét tuyển'}
                </span>
              </Button>
            ) : null}
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation (Identical style to StudentBottomNav at home) */}
      <footer
        aria-label="Thanh điều hướng hồ sơ sinh viên"
        className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t shadow-[0_-2px_12px_rgba(27,47,79,0.08)] backdrop-blur-md select-none md:hidden"
      >
        <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2 pb-[env(safe-area-inset-bottom,0px)]">
          {/* 1. Quay lại */}
          <button
            type="button"
            onClick={() => {
              if (step > 1 && !busy && !readOnly) {
                onSelectStep((step - 1) as ApplicationStep);
                scrollToStepperTop();
              }
            }}
            disabled={busy || step <= 1 || readOnly}
            className={`flex h-full flex-1 flex-col items-center justify-center py-1 transition-colors duration-150 ${
              step <= 1 || readOnly
                ? 'text-fg-subtle cursor-not-allowed opacity-30'
                : 'group text-fg-subtle hover:text-accent cursor-pointer active:scale-95'
            }`}
            title="Quay lại bước trước"
            aria-label="Quay lại"
          >
            <div className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-hover:bg-slate-100">
              <ArrowLeft
                aria-hidden="true"
                className="size-[18px] stroke-[1.8] transition-transform group-hover:scale-105"
              />
            </div>
            <span className="mt-0.5 max-w-[70px] truncate text-center text-[10px] leading-tight tracking-tight">
              Quay lại
            </span>
          </button>

          {/* 2. Hủy bản nháp */}
          <button
            type="button"
            onClick={onWithdrawClick}
            disabled={busy || withdrawPending || readOnly}
            className={`flex h-full flex-1 flex-col items-center justify-center py-1 transition-colors duration-150 ${
              readOnly || busy || withdrawPending
                ? 'text-fg-subtle cursor-not-allowed opacity-30'
                : 'group text-fg-subtle cursor-pointer hover:text-rose-600 active:scale-95'
            }`}
            title="Hủy toàn bộ bản nháp này"
            aria-label="Hủy bản nháp"
          >
            <div className="flex h-7 w-12 items-center justify-center rounded-full transition-colors group-hover:bg-rose-50/70">
              {withdrawPending ? (
                <LoaderCircle className="size-[18px] animate-spin text-rose-500" />
              ) : (
                <Trash2
                  aria-hidden="true"
                  className="size-[18px] stroke-[1.8] transition-transform group-hover:scale-105"
                />
              )}
            </div>
            <span className="mt-0.5 max-w-[70px] truncate text-center text-[10px] leading-tight tracking-tight">
              Hủy nháp
            </span>
          </button>

          {/* 3. Lưu bản nháp */}
          <button
            type="button"
            onClick={onSave}
            disabled={savePending || busy || readOnly}
            className={`flex h-full flex-1 flex-col items-center justify-center py-1 transition-colors duration-150 ${
              readOnly || busy || savePending
                ? 'text-fg-subtle cursor-not-allowed opacity-30'
                : 'group text-fg-subtle hover:text-accent cursor-pointer active:scale-95'
            }`}
            title="Lưu bản nháp"
            aria-label="Lưu bản nháp"
          >
            <div className="group-hover:bg-accent-soft/40 flex h-7 w-12 items-center justify-center rounded-full transition-colors">
              {savePending ? (
                <LoaderCircle className="text-accent size-[18px] animate-spin" />
              ) : (
                <Save
                  aria-hidden="true"
                  className="size-[18px] stroke-[1.8] transition-transform group-hover:scale-105"
                />
              )}
            </div>
            <span className="mt-0.5 max-w-[70px] truncate text-center text-[10px] leading-tight tracking-tight">
              {savePending ? 'Đang lưu' : 'Lưu nháp'}
            </span>
          </button>

          {/* 4. Tiếp tục / Nộp hồ sơ */}
          {step < 4 ? (
            <GoogleNextStepTooltip
              missingCriteria={step === 2 ? (missingMandatoryCriteria ?? []) : []}
              side="top"
            >
              <button
                type="button"
                onClick={onNext}
                disabled={busy}
                className={`flex h-full flex-1 flex-col items-center justify-center py-1 transition-colors duration-150 ${
                  busy
                    ? 'text-fg-subtle cursor-not-allowed opacity-30'
                    : 'group text-fg-subtle hover:text-accent cursor-pointer active:scale-95'
                }`}
                title="Tiếp tục bước tiếp theo"
                aria-label="Tiếp tục"
              >
                <div className="group-hover:bg-accent-soft/40 flex h-7 w-12 items-center justify-center rounded-full transition-colors">
                  <ArrowRight
                    aria-hidden="true"
                    className="size-[18px] stroke-[1.8] transition-transform group-hover:scale-105"
                  />
                </div>
                <span className="mt-0.5 max-w-[70px] truncate text-center text-[10px] leading-tight tracking-tight">
                  Tiếp tục
                </span>
              </button>
            </GoogleNextStepTooltip>
          ) : !readOnly ? (
            <button
              type="button"
              disabled={submitDisabled}
              onClick={onSubmit}
              className={`flex h-full flex-1 flex-col items-center justify-center py-1 transition-colors duration-150 ${
                submitDisabled
                  ? 'text-fg-subtle cursor-not-allowed opacity-50'
                  : 'group text-fg-subtle hover:text-accent cursor-pointer active:scale-95'
              }`}
              title="Nộp hồ sơ"
              aria-label="Nộp hồ sơ"
            >
              <div className="group-hover:bg-accent-soft/40 flex h-7 w-12 items-center justify-center rounded-full transition-colors">
                {isSubmitting ? (
                  <LoaderCircle className="text-accent size-[18px] animate-spin" />
                ) : (
                  <Send
                    aria-hidden="true"
                    className="size-[18px] stroke-[1.8] transition-transform group-hover:scale-105"
                  />
                )}
              </div>
              <span className="mt-0.5 max-w-[70px] truncate text-center text-[10px] leading-tight tracking-tight">
                {editingSubmitted
                  ? 'Nộp lại'
                  : requiresCriteriaResubmission
                    ? 'Nộp lại'
                    : isSupplementMode
                      ? 'Bổ sung'
                      : 'Nộp hồ sơ'}
              </span>
            </button>
          ) : (
            <div className="flex-1" />
          )}
        </div>
      </footer>
    </>,
    host,
  );
}
