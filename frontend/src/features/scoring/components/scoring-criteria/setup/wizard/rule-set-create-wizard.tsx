'use client';

import { AlertCircle, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { cn } from '@/lib/utils';

import { RuleSetSetupFields } from '../rule-set-setup-fields';
import { useRuleSetWizard } from './use-rule-set-wizard';
import type { RuleSetCreateWizardProps, WizardSaveStatus } from './wizard.types';
import { WizardCriteriaStep } from './wizard-criteria-step';
import { WizardFloatingDock } from './wizard-floating-dock';
import { WizardFormStep } from './wizard-form-step';

function getSaveStatusView(
  status: WizardSaveStatus,
  savedAtLabel: string | null,
): { dotClass: string; label: string; textClass: string } | null {
  switch (status) {
    case 'saving':
      return {
        dotClass: 'bg-drive-blue animate-pulse dark:bg-sky-400',
        label: 'Đang lưu...',
        textClass: 'text-slate-600 dark:text-neutral-300',
      };
    case 'saved':
      return {
        dotClass: 'bg-emerald-500',
        label: savedAtLabel ? `Đã lưu lúc ${savedAtLabel}` : 'Đã lưu nháp',
        textClass: 'text-slate-600 dark:text-neutral-300',
      };
    case 'local-saved':
      return {
        dotClass: 'bg-amber-500',
        label: 'Đã lưu tạm trên trình duyệt',
        textClass: 'text-amber-700 dark:text-amber-300',
      };
    case 'error':
      return {
        dotClass: 'bg-rose-500',
        label: 'Chưa lưu — bấm Lưu nháp để thử lại',
        textClass: 'text-rose-600 dark:text-rose-400',
      };
    case 'idle':
    default:
      return null;
  }
}

/** Concept 7 (Silent Canvas + Floating Dock) 3-step RuleSet creation & resume wizard. */
export function RuleSetCreateWizard(props: RuleSetCreateWizardProps) {
  const wizard = useRuleSetWizard(props);
  const [returnStep, setReturnStep] = useState<1 | 2>(2);
  useEffect(() => {
    if (wizard.step === 1 || wizard.step === 2) {
      setReturnStep(wizard.step);
    }
  }, [wizard.step]);
  const saveStatusView = getSaveStatusView(wizard.saveStatus, wizard.savedAtLabel);
  const isBusy = wizard.isDiscarding || wizard.isActivating || wizard.isTransitioning;
  const hasHydrationBlock = Boolean(wizard.hydrationError || wizard.isNonResumable);

  const unassignedCount = wizard.formSync.unassignedCriteria.length;
  const unassignedPreview = wizard.formSync.unassignedCriteria
    .slice(0, 4)
    .map((item) => item.name)
    .join(', ');

  return (
    <DriveSheetMain
      className={wizard.isSubViewOpen ? 'pt-0 pb-0 sm:pt-0 sm:pb-0' : undefined}
      scrollClassName={
        wizard.isSubViewOpen ? 'flex flex-col !pt-0 !pb-0 p-0' : 'pb-10 sm:pb-4 lg:pb-8'
      }
      footer={
        !wizard.isSubViewOpen && !hasHydrationBlock ? (
          <WizardFloatingDock
            canProceedFromStep1={wizard.canProceedFromStep1}
            criteriaCount={wizard.criteria.length}
            hasRuleSetId={Boolean(wizard.ruleSetId)}
            isActivating={wizard.isActivating}
            isDiscarding={wizard.isDiscarding}
            isStep1Complete={wizard.isStep1Complete}
            isTransitioning={wizard.isTransitioning}
            onGoToStep={wizard.goToStep}
            onNextStep={wizard.handleNextStep}
            onSaveDraft={wizard.handleSaveDraftNow}
            orphanedCodes={wizard.formSync.orphanedCodes}
            saveStatus={wizard.saveStatus}
            step={wizard.step}
            templateKind={wizard.step1Fields.templateKind}
          />
        ) : undefined
      }
    >
      {!wizard.isSubViewOpen ? (
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-2 sm:px-6 lg:px-8 lg:pt-0">
          {/* Silent Top Bar */}
          <header className="mb-4 flex items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:mb-6 dark:border-neutral-800">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <BackButton
                className={cn('shrink-0', isBusy && 'pointer-events-none opacity-45')}
                onClick={() => {
                  if (!isBusy) {
                    if (hasHydrationBlock) {
                      wizard.handleExitOnError();
                    } else {
                      void wizard.handleExitPreservingDraft();
                    }
                  }
                }}
                title="Quay lại danh sách bộ tiêu chí"
              />
              <div className="min-w-0 flex-1">
                <p
                  title={wizard.step1Fields.name.trim() || 'Tạo bộ tiêu chí mới'}
                  className="truncate text-sm font-semibold text-slate-800 dark:text-neutral-100"
                >
                  {wizard.step1Fields.name.trim() || 'Tạo bộ tiêu chí mới'}
                </p>
                {!hasHydrationBlock && saveStatusView ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className={cn(
                      'mt-0.5 flex items-center gap-1.5 text-[11px] sm:hidden',
                      saveStatusView.textClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-1.5 shrink-0 rounded-full', saveStatusView.dotClass)}
                    />
                    <span className="truncate">{saveStatusView.label}</span>
                  </div>
                ) : null}
              </div>
            </div>

            {!hasHydrationBlock ? (
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                {saveStatusView ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className={cn(
                      'hidden items-center gap-1.5 text-xs sm:inline-flex',
                      saveStatusView.textClass,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-2 shrink-0 rounded-full', saveStatusView.dotClass)}
                    />
                    <span className="whitespace-nowrap">{saveStatusView.label}</span>
                  </div>
                ) : null}

                {wizard.hasAnyDraftToDiscard ? (
                  <SimpleTooltip content="Xóa bản nháp">
                    <Button
                      type="button"
                      variant="ghost"
                      shape="pill"
                      size="sm"
                      disabled={isBusy}
                      onClick={wizard.requestDiscardDraft}
                      aria-label="Xóa nháp"
                      title="Xóa bản nháp"
                      className="size-8 px-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700 sm:h-8 sm:w-auto sm:px-3 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    >
                      <Trash2 className="size-4 sm:size-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Xóa nháp</span>
                    </Button>
                  </SimpleTooltip>
                ) : null}
              </div>
            ) : null}
          </header>

          {!hasHydrationBlock && wizard.error ? (
            <DismissibleNotice
              role="alert"
              className="mx-auto mb-5 flex max-w-[1040px] items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400"
              />
              <span className="flex-1">{wizard.error}</span>
            </DismissibleNotice>
          ) : null}
        </div>
      ) : null}

      <div
        className={
          wizard.isSubViewOpen
            ? 'flex min-h-0 flex-1 flex-col'
            : 'mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8'
        }
      >
        {wizard.hydrationError ? (
          <div
            role="alert"
            className="mx-auto flex max-w-[760px] flex-col gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900 shadow-xs dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-100"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400"
              />
              <div className="space-y-1">
                <h1 className="text-base font-bold">Không thể tải bản nháp bộ tiêu chí</h1>
                <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                  {scoringErrorMessage(wizard.hydrationError)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                size="pill-sm"
                onClick={() => void wizard.retryHydration()}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={wizard.handleExitOnError}
              >
                <span>Quay lại danh sách</span>
              </Button>
            </div>
          </div>
        ) : null}

        {!wizard.hydrationError && wizard.isNonResumable ? (
          <div
            role="status"
            className="mx-auto flex max-w-[760px] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700 shadow-xs dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
          >
            <span>Bộ tiêu chí này không còn ở trạng thái bản nháp khởi tạo.</span>
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={wizard.handleExitOnError}
            >
              <span>Quay lại danh sách</span>
            </Button>
          </div>
        ) : null}

        {!hasHydrationBlock && (wizard.step === 1 || (wizard.step === 3 && returnStep === 1)) ? (
          <div className="mx-auto w-full max-w-[920px]">
            <RuleSetSetupFields {...wizard.step1Fields} />
          </div>
        ) : null}

        {!hasHydrationBlock && (wizard.step === 2 || (wizard.step === 3 && returnStep === 2)) ? (
          <WizardCriteriaStep
            criteria={wizard.criteria}
            errorMessage={
              wizard.criteriaQuery.error ? scoringErrorMessage(wizard.criteriaQuery.error) : null
            }
            formAssignedCodes={wizard.formSync.assignedCodes}
            isLoading={wizard.criteriaQuery.isPending}
            isRetrying={wizard.criteriaQuery.isFetching}
            onFormTemplateCopied={wizard.resetFormTemplateFromServer}
            onRetry={wizard.retryCriteria}
            onSubViewOpenChange={wizard.setIsSubViewOpen}
            ruleSet={wizard.ruleSet}
            ruleSetId={wizard.ruleSetId}
            ruleSetName={wizard.step1Fields.name}
            versionId={wizard.versionId}
            versionNumber={wizard.versionNumber}
          />
        ) : null}

        {!hasHydrationBlock && wizard.step === 3 ? (
          <WizardFormStep
            criteria={wizard.criteria}
            criteriaError={wizard.criteriaError}
            formResetNonce={wizard.formResetNonce}
            formSync={wizard.formSync}
            formTemplateQuery={wizard.formTemplateQuery}
            isActivating={wizard.isActivating}
            isFormHydrated={wizard.isFormHydrated}
            isRetryingCriteria={wizard.criteriaQuery.isFetching}
            isRetryingFormTemplate={wizard.formTemplateQuery.isFetching}
            liveBlocks={wizard.liveBlocks}
            onBlocksChange={wizard.setLiveBlocks}
            onClose={() => void wizard.goToStep(returnStep)}
            onRequestActivate={wizard.requestActivate}
            onRetryCriteria={wizard.retryCriteria}
            onRetryFormTemplate={wizard.retryFormTemplate}
            onSaveBlocksNow={wizard.saveFormBlocksNow}
            templateKind={wizard.step1Fields.templateKind}
            versionId={wizard.versionId}
          />
        ) : null}
      </div>

      <ConfirmationModal
        isOpen={wizard.showDiscardConfirm}
        onClose={() => wizard.setShowDiscardConfirm(false)}
        variant="danger"
        title="Xác nhận xóa bản nháp"
        description={
          wizard.step1Fields.name.trim()
            ? `Xóa bản nháp "${wizard.step1Fields.name.trim()}" cùng toàn bộ tiêu chí và mẫu đơn đã cấu hình? Thao tác này không thể hoàn tác.`
            : 'Xóa bản nháp bộ tiêu chí này cùng toàn bộ tiêu chí và mẫu đơn đã cấu hình? Thao tác này không thể hoàn tác.'
        }
        confirmText="Xóa bản nháp"
        cancelText="Giữ lại"
        isLoading={wizard.isDiscarding}
        onConfirm={wizard.confirmDiscardDraft}
      />

      <ConfirmationModal
        isOpen={wizard.showUnassignedConfirm}
        onClose={() => wizard.setShowUnassignedConfirm(false)}
        variant="warning"
        zIndexClassName="z-[160]"
        title="Một số tiêu chí chưa được gắn lên mẫu đơn"
        description={
          <>
            Bộ tiêu chí còn <strong>{unassignedCount}</strong> tiêu chí chưa được gắn lên mẫu đơn
            giấy:{' '}
            <span className="font-medium text-slate-900 dark:text-neutral-100">
              {unassignedPreview}
              {unassignedCount > 4 ? `, và ${unassignedCount - 4} tiêu chí khác` : ''}
            </span>
            .
          </>
        }
        note="Nếu đây là chủ đích, bạn vẫn có thể hoàn tất và kích hoạt ngay, hoặc quay lại Bước 3 để kéo-thả thêm tiêu chí vào tờ đơn."
        confirmText="Vẫn kích hoạt"
        cancelText="Quay lại kiểm tra"
        isLoading={wizard.isActivating}
        onConfirm={wizard.confirmActivate}
      />
    </DriveSheetMain>
  );
}
