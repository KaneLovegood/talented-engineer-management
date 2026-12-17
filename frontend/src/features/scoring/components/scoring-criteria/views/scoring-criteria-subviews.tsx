'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import type { DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { useRuleSetActiveEdit } from '@/features/scoring/hooks/use-rule-set-active-edit';
import type { CreateRuleSetInput, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { cn } from '@/lib/utils';

import { ActiveEditCompleteModal } from '../dialogs/active-edit-complete-modal';
import { ActiveEditUnlockModal } from '../dialogs/active-edit-unlock-modal';
import { RuleSetCreateWizard } from '../setup/wizard/rule-set-create-wizard';
import type { WizardStep } from '../setup/wizard/wizard.types';
import { RuleSetManagerModals } from './ui/rule-set-manager-modals';
import {
  ScoringCriteriaFilterBar,
  type ScoringFilterDropdownConfig,
} from './ui/scoring-criteria-filter-bar';
import type { RuleSetCardStatus } from './ui/scoring-criteria-labels';
import { ScoringCriteriaListTable } from './ui/scoring-criteria-list-table';
import { ScoringCriteriaPageHeader } from './ui/scoring-criteria-page-header';
import { useScoringManagerList } from './ui/use-scoring-manager-list';

const KIND_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'ADMISSION', name: 'Tuyển đầu vào' },
  { code: 'PROMOTION', name: 'Xét lên lớp' },
  { code: 'COMPLETION', name: 'Hoàn thành chương trình' },
];

export function Page({
  children,
  className,
  containerClassName,
  footer,
}: {
  children: React.ReactNode;
  className?: string;
  containerClassName?: string;
  footer?: React.ReactNode;
}) {
  return (
    <main
      className={cn(
        'bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)',
        className,
      )}
    >
      <div
        className={cn(
          'mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8',
          containerClassName,
        )}
      >
        {children}
      </div>
      {footer}
    </main>
  );
}

export function ScoringCriteriaCreateView({
  initialRuleSetId,
  initialVersionId,
  initialStep,
  initialSystemTemplateId,
  initialSourceRuleSetId,
  initialLibraryTemplateId,
  initialTemplateKind,
  initialApplicableCohort,
  initialFacultyCode,
  initialMajorCode,
  initialName,
  initialDescription,
  onActivated,
  onCancel,
  onCreated,
  onNonResumableDraft,
}: {
  initialRuleSetId?: string;
  initialVersionId?: string;
  initialStep?: WizardStep;
  initialSystemTemplateId?: string;
  initialSourceRuleSetId?: string;
  initialLibraryTemplateId?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  initialApplicableCohort?: string;
  initialFacultyCode?: string;
  initialMajorCode?: string;
  initialName?: string;
  initialDescription?: string;
  onActivated?: (ruleSetId: string, versionId: string) => void;
  onCancel: () => void;
  onCreated?: (ruleSet: ScoringRuleSet) => Promise<void>;
  onNonResumableDraft?: (ruleSetId: string, versionId?: string) => void;
}) {
  return (
    <RuleSetCreateWizard
      initialRuleSetId={initialRuleSetId}
      initialVersionId={initialVersionId}
      initialStep={initialStep}
      initialSystemTemplateId={initialSystemTemplateId}
      initialSourceRuleSetId={initialSourceRuleSetId}
      initialLibraryTemplateId={initialLibraryTemplateId}
      initialTemplateKind={initialTemplateKind}
      initialApplicableCohort={initialApplicableCohort}
      initialFacultyCode={initialFacultyCode}
      initialMajorCode={initialMajorCode}
      initialName={initialName}
      initialDescription={initialDescription}
      onActivated={onActivated}
      onCancel={onCancel}
      onCreated={onCreated}
      onNonResumableDraft={onNonResumableDraft}
    />
  );
}

export function ScoringCriteriaManagerList({
  canCreate,
  canDeactivate,
  canDelete,
  canManage,
  onCopyRuleSet,
  onCreate,
  onManage,
  canManageSystemTemplates,
  onCreateSystemTemplate,
  onManageSystemTemplate: _onManageSystemTemplate,
  topNav,
  statusTab = 'PUBLISHED',
}: {
  canCreate: boolean;
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  onCopyRuleSet?: (ruleSet: ScoringRuleSet) => void;
  onCreate: (systemTemplateId?: string) => void;
  onManage: (ruleSetId: string, versionId?: string) => void;
  canManageSystemTemplates: boolean;
  onCreateSystemTemplate: () => void;
  onManageSystemTemplate?: (templateId: string) => void;
  topNav?: React.ReactNode;
  statusTab?: RuleSetCardStatus | 'ALL';
}) {
  const vm = useScoringManagerList({ onManage, statusTab });
  const activeEdit = useRuleSetActiveEdit({
    onFallbackClone: (ruleSet, versionId) => vm.setCloneConfirm({ ruleSet, versionId }),
    onUnlocked: (ruleSetId, versionId) => onManage(ruleSetId, versionId),
  });

  const filterDropdowns: ScoringFilterDropdownConfig[] = [
    {
      label: 'Khóa',
      allLabel: 'Tất cả khóa',
      value: vm.selectedCohort,
      options: vm.cohortFilterOptions,
      onSelect: (val) => {
        vm.setSelectedCohort(val);
        vm.setPage(1);
      },
    },
    {
      label: 'Loại tiêu chí',
      allLabel: 'Tất cả loại bộ tiêu chí',
      value: vm.selectedKind,
      options: KIND_FILTER_OPTIONS,
      onSelect: (val) => {
        vm.setSelectedKind(val as typeof vm.selectedKind);
        vm.setPage(1);
      },
    },
  ];

  const showPagination =
    !(vm.isLoading && vm.sortedRuleSets.length === 0) &&
    vm.sortedRuleSets.length > 0 &&
    Boolean(vm.pagination && vm.pagination.total > 0);

  return (
    <Page
      className={cn(
        'flex h-dvh max-h-dvh flex-col overflow-hidden bg-white pt-18 text-slate-900 sm:pt-20 dark:bg-neutral-950 dark:text-neutral-100',
        showPagination ? 'pb-0' : 'pb-4 sm:pb-6 lg:pb-6',
      )}
      containerClassName="flex min-h-0 flex-1 flex-col gap-4 space-y-0 pt-0"
      footer={
        showPagination && vm.pagination ? (
          <PinnedPaginationFooter
            page={vm.page}
            totalPages={vm.pagination.totalPages}
            totalItems={vm.pagination.total}
            hasPreviousPage={vm.pagination.hasPreviousPage}
            hasNextPage={vm.pagination.hasNextPage}
            onPageChange={(newPage) => vm.setPage(newPage)}
            pageSize={vm.visiblePageSize}
            pageSizeOptions={vm.pagination.total > 5 ? [5, 10] : [5]}
            onPageSizeChange={(size) => {
              vm.setPageSize(size);
              vm.setPage(1);
            }}
            itemLabel="bộ tiêu chí"
          />
        ) : undefined
      }
    >
      <div className="shrink-0">
        {/* Thanh bộ lọc & nút thao tác cùng hàng để tổng thể trang gọn và nhích lên trên */}
        <ScoringCriteriaFilterBar
          topNav={topNav}
          isFilterActive={vm.isFilterActive}
          onResetFilters={vm.handleResetFilters}
          searchQuery={vm.searchQuery}
          onSearchChange={(val) => {
            vm.setSearchQuery(val);
            vm.setPage(1);
          }}
          filters={filterDropdowns}
          actions={
            <ScoringCriteriaPageHeader
              canCreate={canCreate}
              canManageSystemTemplates={canManageSystemTemplates}
              onCreate={() => onCreate()}
              onCreateSystemTemplate={onCreateSystemTemplate}
              onViewModeChange={vm.setViewMode}
              viewMode={vm.viewMode}
            />
          }
        />
      </div>

      {vm.error ? (
        <DismissibleNotice
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger flex shrink-0 items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle aria-hidden="true" className="size-5 shrink-0" />
            {vm.error}
          </span>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={() => void vm.ruleSetsQuery.refetch()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Thử lại</span>
          </Button>
        </DismissibleNotice>
      ) : null}

      <ScoringCriteriaListTable
        canCreate={canCreate}
        canDeactivate={canDeactivate}
        canDelete={canDelete}
        canManage={canManage}
        isDeleteVersionPending={vm.deleteVersionMutation.isPending}
        isFilterActive={vm.isFilterActive}
        isLoading={vm.isLoading}
        isSearching={vm.isSearching}
        isStatusChangePending={vm.isStatusChangePending}
        onCloneVersion={(ruleSet, versionId) => vm.setCloneConfirm({ ruleSet, versionId })}
        onCopyRuleSet={onCopyRuleSet}
        onCreate={() => onCreate()}
        onDeleteVersion={vm.requestDeleteVersion}
        onManage={onManage}
        onRequestStatusChange={vm.requestStatusChange}
        onResetFilters={vm.handleResetFilters}
        onShare={vm.setShareRuleSet}
        onSort={vm.handleSort}
        onUnlockActiveEdit={activeEdit.openUnlockModal}
        rawTotalCount={vm.rawRuleSets.length}
        ruleSets={vm.sortedRuleSets}
        sortDirection={vm.sortDirection}
        sortField={vm.sortField}
        viewMode={vm.viewMode}
      />

      <RuleSetManagerModals
        cloneConfirm={vm.cloneConfirm}
        deleteBlocked={vm.deleteBlocked}
        deleteConfirm={vm.deleteConfirm}
        deleteVersionConfirm={vm.deleteVersionConfirm}
        isCloning={vm.cloneMutation.isPending}
        isDeletingRuleSet={vm.deleteMutation.isPending}
        isDeletingVersion={vm.deleteVersionMutation.isPending}
        isUpdatingStatus={vm.isStatusChangePending}
        onCloseClone={() => vm.setCloneConfirm(null)}
        onCloseDeleteBlocked={() => vm.setDeleteBlocked(null)}
        onCloseDeleteConfirm={() => vm.setDeleteConfirm(null)}
        onCloseDeleteVersion={() => vm.setDeleteVersionConfirm(null)}
        onCloseShare={() => vm.setShareRuleSet(null)}
        onCloseStatusChange={() => vm.setPendingStatusChange(null)}
        onConfirmClone={(ruleSetId, versionId) => vm.cloneMutation.mutate({ ruleSetId, versionId })}
        onConfirmDeleteRuleSet={vm.handleConfirmDelete}
        onConfirmDeleteVersion={vm.handleConfirmDeleteVersion}
        onConfirmStatusChange={vm.confirmStatusChange}
        onProceedDeleteFromBlocked={vm.handleProceedDeleteFromBlocked}
        pendingStatusChange={vm.pendingStatusChange}
        shareRuleSet={vm.shareRuleSet}
      />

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
    </Page>
  );
}
