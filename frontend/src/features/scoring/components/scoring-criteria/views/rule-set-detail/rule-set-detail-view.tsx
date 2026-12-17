'use client';

import { AlertCircle, AlertTriangle, BookOpen, CheckCircle2, Info } from 'lucide-react';
import { useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { TableSkeleton } from '@/components/ui/skeleton';
import type { CanvasActionRequest } from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import { useRuleSetActiveEdit } from '@/features/scoring/hooks/use-rule-set-active-edit';

import { CriterionErrorBoundary } from '../../criterion/criterion-error-boundary';
import { ScoringCriterionForm } from '../../criterion/scoring-criterion-form';
import { ActiveEditCompleteModal } from '../../dialogs/active-edit-complete-modal';
import { ActiveEditUnlockModal } from '../../dialogs/active-edit-unlock-modal';
import { RuleSetSetup } from '../../setup/rule-set-setup';
import { ScoringCriteriaReuseView } from '../scoring-criteria-reuse-view';
import type { RuleSetDetailViewProps } from './rule-set-detail.types';
import { RuleSetDetailCriteriaSection } from './rule-set-detail-criteria-section';
import { RuleSetDetailDock } from './rule-set-detail-dock';
import { RuleSetDetailFormSection } from './rule-set-detail-form-section';
import { RuleSetDetailHeader } from './rule-set-detail-header';
import { RuleSetDetailInfoSection } from './rule-set-detail-info-section';
import { RuleSetDetailModals } from './rule-set-detail-modals';
import { useRuleSetDetail } from './use-rule-set-detail';

/**
 * Concept 7 (Silent Canvas + Bottom Dock) RuleSet Detail / Manage View,
 * aligned visually with `RuleSetCreateWizard` (`1. Thông tin` · `2. Tiêu chí` · `3. Mẫu đơn`).
 */
export function RuleSetDetailView(props: RuleSetDetailViewProps) {
  const { isSystemTemplate = false, onExit, onOpenReuse } = props;
  const vm = useRuleSetDetail(props);
  const [formActionRequest, setFormActionRequest] = useState<CanvasActionRequest | null>(null);
  const activeEdit = useRuleSetActiveEdit({
    onFallbackClone: () => vm.setShowCloneConfirmModal(true),
    onUnlocked: (_ruleSetId, versionId) => vm.handleSelectVersion(versionId),
  });

  if (vm.user?.roleCodes?.includes('STUDENT')) {
    return (
      <AccessDeniedView
        title="Truy cập bị từ chối"
        message="Sinh viên không được phép truy cập hệ thống quản lý bộ tiêu chí."
      />
    );
  }

  if (!vm.hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (vm.showReuseLibrary && vm.selectedVersionId) {
    return (
      <ScoringCriteriaReuseView
        targetRuleSet={vm.selectedRuleSet}
        targetVersionId={vm.selectedVersionId}
        onExit={() => vm.setShowReuseLibrary(false)}
        onCopied={async () => {
          await vm.refreshSelection();
          vm.setShowReuseLibrary(false);
        }}
      />
    );
  }

  if (vm.showForm || Boolean(vm.editing)) {
    return (
      <CriterionErrorBoundary>
        <ScoringCriterionForm
          key={vm.editing?.id ?? 'new'}
          criterion={vm.editing}
          existingCriteria={vm.criteria}
          ruleSetName={vm.selectedRuleSet?.name}
          versionNumber={vm.selectedVersion?.versionNumber}
          onClose={() => {
            vm.setEditing(null);
            vm.setShowForm(false);
          }}
          onSave={vm.save}
          onDelete={vm.isEditable ? vm.remove : undefined}
        />
      </CriterionErrorBoundary>
    );
  }

  const showDock = !vm.isLoading && Boolean(vm.selectedRuleSet);
  const isAmberBanner = vm.canCommentRuleSet || vm.canRequestAccess;
  let readOnlyBannerText = 'Bạn đang xem bộ tiêu chí theo phạm vi công bố (chỉ xem).';
  if (vm.canCommentRuleSet) {
    readOnlyBannerText =
      'Bạn đang ở chế độ xem và nhận xét. Bạn có thể thêm bình luận hoặc góp ý trên các tiêu chí.';
  } else if (vm.canRequestAccess) {
    readOnlyBannerText =
      'Bạn đang ở chế độ xem theo phạm vi công bố. Bạn có thể yêu cầu quyền bình luận hoặc chỉnh sửa.';
  }

  return (
    <DriveSheetMain
      scrollClassName="pb-16 sm:pb-8 lg:pb-10"
      footer={
        showDock ? (
          <RuleSetDetailDock
            activeSection={vm.activeSection}
            criteriaCount={vm.criteria.length}
            formSync={vm.formSync}
            isBusy={vm.isBusy}
            isCompletingActiveEdit={activeEdit.isCompleting}
            isDraft={vm.isDraft}
            isEditable={vm.isEditable}
            isEditing={vm.isEditing}
            isManageable={vm.isManageable}
            isPublishedAndEditable={vm.isPublishedAndEditable}
            isSavingRuleSet={vm.isSavingRuleSet}
            onCancelEdit={() => vm.setIsEditing(false)}
            onRequestClone={() => vm.setShowCloneConfirmModal(true)}
            onRequestCompleteActiveEdit={() => {
              if (!vm.selectedVersion || !vm.selectedRuleSet) {
                return;
              }
              activeEdit.requestCompleteActiveEdit({
                versionId: vm.selectedVersion.id,
                ruleSetName: vm.selectedRuleSet.name,
                expectedUpdatedAt: vm.selectedVersion.updatedAt,
              });
            }}
            onRequestPublish={vm.requestPublish}
            onRequestUnlockActiveEdit={() => {
              if (!vm.selectedRuleSet || !vm.selectedVersion) {
                return;
              }
              activeEdit.openUnlockModal(vm.selectedRuleSet, vm.selectedVersion);
            }}
            onSelectSection={vm.handleSelectSection}
            selectedVersion={vm.selectedVersion}
          />
        ) : undefined
      }
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-2 sm:px-6 lg:px-8 lg:pt-0">
        <RuleSetDetailHeader
          activeSection={vm.activeSection}
          isSystemTemplate={isSystemTemplate}
          onExit={onExit}
          vm={vm}
        />

        {vm.visibleMessage ? (
          <DismissibleNotice
            role={vm.visibleMessage.error ? 'alert' : 'status'}
            className={`mb-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
              vm.visibleMessage.error
                ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
            }`}
          >
            {vm.visibleMessage.error ? (
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            ) : (
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            )}
            <span>{vm.visibleMessage.text}</span>
          </DismissibleNotice>
        ) : null}

        {!isSystemTemplate &&
        Boolean(vm.sharingInfo) &&
        !vm.canEditRuleSet &&
        vm.selectedRuleSet ? (
          <DismissibleNotice
            role="status"
            dismissKey={vm.selectedRuleSet.id}
            className={`mx-auto mb-5 flex max-w-[1040px] items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
              isAmberBanner
                ? 'border-amber-200/80 bg-amber-50/80 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100'
                : 'border-line bg-surface-2 text-fg'
            }`}
          >
            <Info
              className={`mt-0.5 size-4 shrink-0 ${
                isAmberBanner ? 'text-amber-600 dark:text-amber-400' : 'text-fg-muted'
              }`}
              aria-hidden="true"
            />
            <span>{readOnlyBannerText}</span>
          </DismissibleNotice>
        ) : null}

        {!isSystemTemplate && vm.selectedVersion?.editingForActiveCycles === true ? (
          <DismissibleNotice
            role="status"
            dismissKey={vm.selectedVersion.id}
            className="mx-auto mb-5 flex max-w-[1040px] flex-col gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:text-sm dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
              />
              <span>
                Bộ tiêu chí đang tạm khóa để chỉnh sửa trực tiếp cho đợt chưa kết thúc. Sau khi hoàn
                tất cập nhật tiêu chí và mẫu đơn, hãy nhấn nút hoàn tất để kích hoạt lại và đồng bộ
                xuống các đợt liên kết.
              </span>
            </div>
            {vm.isManageable && vm.selectedVersion ? (
              <Button
                type="button"
                variant="drive-tonal"
                shape="pill"
                size="pill-sm"
                disabled={vm.isBusy || activeEdit.isCompleting}
                onClick={() => {
                  if (!vm.selectedVersion || !vm.selectedRuleSet) {
                    return;
                  }
                  activeEdit.requestCompleteActiveEdit({
                    versionId: vm.selectedVersion.id,
                    ruleSetName: vm.selectedRuleSet.name,
                    expectedUpdatedAt: vm.selectedVersion.updatedAt,
                  });
                }}
                className="shrink-0"
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>
                  {activeEdit.isCompleting
                    ? 'Đang kích hoạt lại...'
                    : 'Hoàn tất chỉnh sửa & kích hoạt lại'}
                </span>
              </Button>
            ) : null}
          </DismissibleNotice>
        ) : null}
      </div>

      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {vm.isLoading ? (
          <div className="mx-auto max-w-[1040px]">
            <TableSkeleton label="Đang tải tiêu chí đánh giá" rows={4} />
          </div>
        ) : vm.ruleSets.length === 0 && !isSystemTemplate ? (
          <div className="mx-auto max-w-[920px]">
            <RuleSetSetup
              layout="plain"
              onCreated={async () => {
                await vm.queryClient.invalidateQueries({
                  queryKey: scoringQueryKeys.ruleSetsRoot(),
                });
              }}
            />
          </div>
        ) : vm.ruleSets.length === 0 || !vm.selectedRuleSet ? (
          <div className="mx-auto flex min-h-64 max-w-[720px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/70 p-6 text-center dark:border-neutral-700 dark:bg-neutral-900/50">
            <span className="bg-accent-soft/60 text-accent grid size-12 place-items-center rounded-2xl">
              <BookOpen aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-neutral-100">
              {isSystemTemplate ? 'Chưa có mẫu hệ thống' : 'Không tìm thấy bộ tiêu chí'}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500 dark:text-neutral-400">
              {isSystemTemplate
                ? 'Hãy bắt đầu bằng cách tạo mẫu tiêu chí hệ thống đầu tiên.'
                : 'Bộ tiêu chí không tồn tại hoặc bạn không có quyền truy cập.'}
            </p>
          </div>
        ) : (
          <>
            {vm.activeSection === 'info' ||
            (vm.activeSection === 'form' && vm.lastNonFormSection === 'info') ? (
              <section id="rule-set-panel-info" role="tabpanel" aria-labelledby="rule-set-tab-info">
                <RuleSetDetailInfoSection
                  isBusy={vm.isBusy}
                  isEditable={vm.isEditable}
                  isEditing={vm.isEditing}
                  isManageable={vm.isManageable}
                  isSystemTemplate={isSystemTemplate}
                  onSavingChange={vm.setIsSavingRuleSet}
                  onStartEditing={vm.handleStartEditing}
                  onUpdated={vm.handleRuleSetUpdated}
                  ruleSet={vm.selectedRuleSet}
                />
              </section>
            ) : null}

            {vm.activeSection === 'criteria' ||
            (vm.activeSection === 'form' && vm.lastNonFormSection === 'criteria') ? (
              <section
                id="rule-set-panel-criteria"
                role="tabpanel"
                aria-labelledby="rule-set-tab-criteria"
              >
                <RuleSetDetailCriteriaSection
                  criteria={vm.criteria}
                  formSync={vm.formSync}
                  isBusy={vm.isBusy}
                  isEditable={vm.isEditable}
                  isLoading={
                    vm.versionsQuery.isLoading ||
                    (Boolean(vm.selectedVersionId) && vm.criteriaQuery.isLoading)
                  }
                  isPublishedAndEditable={vm.isPublishedAndEditable}
                  onAddCriterion={() => {
                    vm.setEditing(null);
                    vm.setShowForm(true);
                  }}
                  onCommentCriterion={
                    !isSystemTemplate
                      ? (criterion) => {
                          vm.setActiveCommentTarget({
                            targetId: criterion.id,
                            targetLabel: criterion.name,
                          });
                          vm.setIsCommentsOpen(true);
                        }
                      : undefined
                  }
                  onDeleteCriterion={(criterionId) => vm.setDeleteCriterionId(criterionId)}
                  onDetailCriterion={(criterion) => vm.setDetailing(criterion)}
                  onEditCriterion={(criterion) => vm.setEditing(criterion)}
                  onOpenEnglishBenchmark={() => vm.setShowEnglishBenchmarkModal(true)}
                  onOpenFormSection={() => {
                    const kind =
                      vm.formSync.orphanedCodes.length > 0 ? 'FOCUS_ORPHAN' : 'OPEN_CRITERIA';
                    setFormActionRequest((prev) => ({ kind, seq: (prev?.seq ?? 0) + 1 }));
                    vm.handleSelectSection('form');
                  }}
                  onOpenReuse={() => {
                    if (onOpenReuse && vm.selectedRuleSetId && vm.selectedVersionId) {
                      onOpenReuse(vm.selectedRuleSetId, vm.selectedVersionId);
                    } else {
                      vm.setShowReuseLibrary(true);
                    }
                  }}
                  selectedVersion={vm.selectedVersion}
                />
              </section>
            ) : null}

            {vm.activeSection === 'form' ? (
              <section id="rule-set-panel-form" role="tabpanel" aria-labelledby="rule-set-tab-form">
                <RuleSetDetailFormSection
                  key={vm.selectedVersionId || 'no-version'}
                  actionRequest={formActionRequest}
                  criteria={vm.criteria}
                  formTemplateQuery={vm.versionFormQuery}
                  isEditable={vm.isEditable}
                  onClose={() => {
                    setFormActionRequest(null);
                    vm.handleCloseFormSection();
                  }}
                  onLiveBlocksChange={(blocks) =>
                    vm.setLiveFormBlocks({ blocks, versionId: vm.selectedVersionId })
                  }
                  ruleSet={vm.selectedRuleSet}
                  versionId={vm.selectedVersionId}
                  versionNumber={vm.selectedVersion?.versionNumber}
                />
              </section>
            ) : null}
          </>
        )}
      </div>

      <RuleSetDetailModals isSystemTemplate={isSystemTemplate} vm={vm} />

      <ActiveEditUnlockModal
        errorMessage={activeEdit.impactErrorMessage}
        impact={activeEdit.impact}
        isLoading={activeEdit.isImpactLoading}
        isOpen={Boolean(activeEdit.unlockTarget)}
        isUnlocking={activeEdit.isUnlocking}
        onClose={activeEdit.closeUnlockModal}
        onConfirmUnlock={activeEdit.confirmUnlock}
        onFallbackClone={activeEdit.fallbackClone}
        ruleSetName={activeEdit.unlockTarget?.ruleSet.name ?? ''}
        versionNumber={activeEdit.unlockTarget?.version.versionNumber ?? 1}
      />

      <ActiveEditCompleteModal
        isOpen={Boolean(activeEdit.reopenModalState)}
        isReopening={activeEdit.isReopening}
        onClose={activeEdit.closeReopenModal}
        onConfirmReopen={activeEdit.confirmReopen}
        pausedCycles={activeEdit.reopenModalState?.pausedCycles ?? []}
        ruleSetName={activeEdit.reopenModalState?.ruleSetName ?? ''}
      />
    </DriveSheetMain>
  );
}
