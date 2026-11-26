'use client';

import { ArrowRight, Check, CheckCircle2, ChevronRight, LoaderCircle, Lock } from 'lucide-react';
import { Fragment } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { CreateRuleSetInput } from '@/features/scoring/types/scoring.types';
import { cn } from '@/lib/utils';

import type { WizardSaveStatus, WizardStep } from './wizard.types';
import { getWizardStepAccess } from './wizard-routing';

export interface WizardFloatingDockProps {
  canProceedFromStep1: boolean;
  criteriaCount: number;
  hasRuleSetId: boolean;
  isActivating: boolean;
  isDiscarding: boolean;
  isStep1Complete: boolean;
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
  isCompleted: boolean;
  label: string;
  locked: boolean;
  lockedReason: string | null;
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

/** Fixed bottom navigation & action bar with sequential step unlock for the 3-step RuleSet wizard. */
export function WizardFloatingDock({
  canProceedFromStep1,
  criteriaCount,
  hasRuleSetId,
  isActivating,
  isDiscarding,
  isStep1Complete,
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
  const stepAccess = getWizardStepAccess({ criteriaCount, hasRuleSetId, isStep1Complete });
  const activateDisabledReason = getActivateDisabledReason(criteriaCount, orphanedCodes);

  const stepItems: StepNavItem[] = [
    {
      isCompleted: isStep1Complete && step > 1,
      label: '1. Thông tin',
      locked: false,
      lockedReason: null,
      step: 1,
    },
    {
      isCompleted: stepAccess.canAccessStep3 && step > 2,
      label: `2. Tiêu chí (${criteriaCount})`,
      locked: !stepAccess.canAccessStep2,
      lockedReason: stepAccess.step2LockedReason,
      step: 2,
    },
    {
      isCompleted: false,
      label: '3. Mẫu đơn',
      locked: !stepAccess.canAccessStep3,
      lockedReason: stepAccess.step3LockedReason,
      optionalHint: templateKind !== 'ADMISSION' ? '(Tùy chọn)' : undefined,
      step: 3,
    },
  ];

  let isPrimaryDisabled = isBusy || Boolean(activateDisabledReason);
  let primaryDisabledReason: string | null = !isBusy ? activateDisabledReason : null;
  if (step === 1) {
    isPrimaryDisabled = !canProceedFromStep1 || !stepAccess.canAccessStep2;
    primaryDisabledReason = !isBusy ? stepAccess.step2LockedReason : null;
  } else if (step === 2) {
    isPrimaryDisabled = isBusy || !stepAccess.canAccessStep3;
    primaryDisabledReason = !isBusy ? stepAccess.step3LockedReason : null;
  }

  const primaryButton = (
    <Button
      type="button"
      variant="drive-primary"
      shape="pill"
      size="pill-sm"
      disabled={isPrimaryDisabled}
      onClick={() => void onNextStep()}
    >
      {renderPrimaryButtonContent({ isActivating, isTransitioning, step })}
    </Button>
  );

  return (
    <footer
      aria-label="Thanh điều hướng tạo bộ tiêu chí"
      className="border-line/80 bg-drive-surface/95 lg:bg-drive-surface fixed inset-x-0 bottom-0 z-30 border-t shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur-md lg:static lg:inset-auto lg:z-20 lg:shadow-none lg:backdrop-blur-none dark:shadow-[0_-4px_16px_rgba(0,0,0,0.28)] lg:dark:shadow-none"
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-3 lg:px-8">
        <nav
          aria-label="Các bước thiết lập"
          className="flex items-center justify-between gap-1 sm:flex-wrap sm:justify-start sm:gap-1.5"
        >
          {stepItems.map((item, index) => {
            const isActive = step === item.step;
            const isDisabled = isBusy || item.locked;
            const stepButton = (
              <button
                type="button"
                disabled={isDisabled}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => void onGoToStep(item.step)}
                className={cn(
                  'focus-visible:ring-drive-blue/40 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-xs whitespace-nowrap transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed sm:px-3.5 sm:text-[13px]',
                  isActive
                    ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold'
                    : item.locked
                      ? 'text-fg-subtle font-medium opacity-55'
                      : 'text-fg-muted hover:bg-surface-2 hover:text-fg font-medium disabled:opacity-45',
                )}
              >
                {item.locked ? (
                  <Lock className="size-3 shrink-0 opacity-75" aria-hidden="true" />
                ) : item.isCompleted ? (
                  <Check
                    className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="tabular-nums">{item.label}</span>
                {item.optionalHint ? (
                  <span className="hidden text-[11px] font-normal opacity-75 sm:inline">
                    {item.optionalHint}
                  </span>
                ) : null}
              </button>
            );

            return (
              <Fragment key={item.step}>
                {index > 0 ? (
                  <ChevronRight
                    aria-hidden="true"
                    className={cn(
                      'hidden size-3.5 shrink-0 md:block',
                      item.locked ? 'text-fg-subtle/35' : 'text-fg-subtle/70',
                    )}
                  />
                ) : null}
                {item.locked && item.lockedReason ? (
                  <SimpleTooltip content={item.lockedReason} side="top">
                    <span className="inline-flex">{stepButton}</span>
                  </SimpleTooltip>
                ) : (
                  stepButton
                )}
              </Fragment>
            );
          })}
        </nav>

        <div className="border-line/60 flex shrink-0 items-center justify-between gap-2 border-t pt-2 sm:justify-end sm:border-t-0 sm:pt-0">
          <Button
            type="button"
            variant="ghost"
            shape="pill"
            size="pill-sm"
            disabled={isBusy}
            onClick={() => void onSaveDraft()}
            className="text-fg-muted hover:bg-surface-2 hover:text-fg"
          >
            {saveStatus === 'saving' ? (
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            <span>Lưu nháp</span>
          </Button>

          {primaryDisabledReason ? (
            <SimpleTooltip content={primaryDisabledReason} side="top" align="end">
              <span className="inline-flex">{primaryButton}</span>
            </SimpleTooltip>
          ) : (
            primaryButton
          )}
        </div>
      </div>
    </footer>
  );
}
