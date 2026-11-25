'use client';

import { ArrowRight, CheckCircle2, LoaderCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CreateRuleSetInput } from '@/features/scoring/types/scoring.types';
import { cn } from '@/lib/utils';

import type { WizardSaveStatus, WizardStep } from './wizard.types';

export interface WizardFloatingDockProps {
  canProceedFromStep1: boolean;
  criteriaCount: number;
  hasRuleSetId: boolean;
  isActivating: boolean;
  isDiscarding: boolean;
  isTransitioning: boolean;
  onGoToStep: (targetStep: WizardStep) => void | Promise<void>;
  onNextStep: () => void | Promise<void>;
  onSaveDraft: () => void | Promise<void>;
  orphanedCodes: string[];
  saveStatus: WizardSaveStatus;
  step: WizardStep;
  templateKind: NonNullable<CreateRuleSetInput['templateKind']>;
}

interface StepNavItem {
  enabled: boolean;
  label: string;
  optionalHint?: string;
  step: WizardStep;
}

function getActivateDisabledReason(criteriaCount: number, orphanedCodes: string[]): string | null {
  if (criteriaCount === 0) {
    return 'Cần thêm ít nhất 1 tiêu chí trước khi hoàn tất và kích hoạt.';
  }
  if (orphanedCodes.length > 0) {
    return `Mẫu đơn còn gắn mã tiêu chí đã xóa (${orphanedCodes.join(', ')}). Vui lòng cập nhật mẫu đơn trước khi kích hoạt.`;
  }
  return null;
}

function renderPrimaryButtonContent({
  isActivating,
  isTransitioning,
  step,
}: {
  isActivating: boolean;
  isTransitioning: boolean;
  step: WizardStep;
}) {
  if (step === 3) {
    if (isActivating) {
      return (
        <>
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
          <span>Đang kích hoạt...</span>
        </>
      );
    }
    return (
      <>
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        <span>Hoàn tất &amp; Kích hoạt</span>
      </>
    );
  }
  if (isTransitioning) {
    return (
      <>
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
        <span>Đang lưu...</span>
      </>
    );
  }
  return (
    <>
      <span>Tiếp tục</span>
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </>
  );
}

/** Floating bottom Concept 7 navigation & action dock for the 3-step RuleSet wizard. */
export function WizardFloatingDock({
  canProceedFromStep1,
  criteriaCount,
  hasRuleSetId,
  isActivating,
  isDiscarding,
  isTransitioning,
  onGoToStep,
  onNextStep,
  onSaveDraft,
  orphanedCodes,
  saveStatus,
  step,
  templateKind,
}: WizardFloatingDockProps) {
  const isBusy = isTransitioning || isActivating || isDiscarding;
  const canNavigateLaterSteps = hasRuleSetId || canProceedFromStep1;
  const activateDisabledReason = getActivateDisabledReason(criteriaCount, orphanedCodes);

  const stepItems: StepNavItem[] = [
    { enabled: !isBusy, label: '1. Thông tin', step: 1 },
    { enabled: !isBusy && canNavigateLaterSteps, label: `2. Tiêu chí (${criteriaCount})`, step: 2 },
    {
      enabled: !isBusy && canNavigateLaterSteps,
      label: '3. Mẫu đơn',
      optionalHint: templateKind !== 'ADMISSION' ? '(Tùy chọn)' : undefined,
      step: 3,
    },
  ];

  let isPrimaryDisabled = isBusy || Boolean(activateDisabledReason);
  if (step === 1) {
    isPrimaryDisabled = !canProceedFromStep1;
  } else if (step === 2) {
    isPrimaryDisabled = isBusy || !canNavigateLaterSteps;
  }

  const primaryButton = (
    <Button
      type="button"
      variant="drive-primary"
      shape="pill"
      size="pill-sm"
      disabled={isPrimaryDisabled}
      onClick={() => void onNextStep()}
      className="shadow-xs"
    >
      {renderPrimaryButtonContent({ isActivating, isTransitioning, step })}
    </Button>
  );

  return (
    <div className="pointer-events-none sticky bottom-4 z-30 mt-6 flex justify-center px-3">
      <div
        role="region"
        aria-label="Thanh điều hướng tạo bộ tiêu chí"
        className="pointer-events-auto flex w-full max-w-[366px] flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-2.5 shadow-lg backdrop-blur-md sm:w-auto sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-2 sm:rounded-full sm:px-3 sm:py-1.5 dark:border-neutral-700 dark:bg-neutral-900/95"
      >
        <nav
          aria-label="Các bước thiết lập"
          className="flex flex-wrap items-center justify-center gap-1"
        >
          {stepItems.map((item) => {
            const isActive = step === item.step;
            return (
              <button
                key={item.step}
                type="button"
                disabled={!item.enabled}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => void onGoToStep(item.step)}
                className={cn(
                  'inline-flex items-center rounded-full px-2.5 py-1.5 text-xs whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45 sm:px-3',
                  isActive
                    ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold dark:bg-sky-950/75 dark:text-sky-200'
                    : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white',
                )}
              >
                <span>{item.label}</span>
                {item.optionalHint ? (
                  <span className="ml-1 text-[10px] font-normal opacity-75">
                    {item.optionalHint}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <span
          aria-hidden="true"
          className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-neutral-700"
        />

        <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2 sm:justify-start sm:border-t-0 sm:pt-0 dark:border-neutral-800">
          <Button
            type="button"
            variant="ghost"
            shape="pill"
            size="pill-sm"
            disabled={isBusy}
            onClick={() => void onSaveDraft()}
            className="text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            {saveStatus === 'saving' ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            <span>Lưu nháp</span>
          </Button>

          {step === 3 && activateDisabledReason ? (
            <SimpleTooltip content={activateDisabledReason} side="top">
              <span className="inline-flex">{primaryButton}</span>
            </SimpleTooltip>
          ) : (
            primaryButton
          )}
        </div>
      </div>
    </div>
  );
}
