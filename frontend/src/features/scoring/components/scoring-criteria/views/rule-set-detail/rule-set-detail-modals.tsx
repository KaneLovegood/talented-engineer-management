'use client';

import { AlertCircle, ArrowUpRight, Info } from 'lucide-react';
import Link from 'next/link';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import { replaceWorkspaceUrl } from '@/features/workspace-tabs/lib/sync-route-query';

import { ScoringCommentsSidebar } from '../../comments/scoring-comments-sidebar';
import { ScoringCriterionDetailDrawer } from '../../criterion/scoring-criterion-detail-drawer';
import { ScoringCriterionScoreExampleDialog } from '../../criterion/scoring-criterion-score-example';
import { EnglishBenchmarkModal } from '../../dialogs/english-benchmark-modal';
import { RequestAccessDialog } from '../../dialogs/request-access-dialog';
import { ScoringDeleteBlockedModal } from '../../dialogs/scoring-delete-blocked-modal';
import { ScoringRuleSetShareModal } from '../../dialogs/scoring-rule-set-share-modal';
import type { RuleSetDetailVM } from './use-rule-set-detail';

interface RuleSetDetailModalsProps {
  isSystemTemplate: boolean;
  vm: RuleSetDetailVM;
}

/** All confirmation modals, drawers, sharing/access dialogs, and comments sidebar for RuleSet detail. */
export function RuleSetDetailModals({ isSystemTemplate, vm }: RuleSetDetailModalsProps) {
  const {
    activateVersionMutation,
    activeCommentTarget,
    canCommentRuleSet,
    canManageSharing,
    clone,
    cloneMutation,
    criteria,
    deactivateBlockedData,
    deactivateConfirmIntent,
    deactivateVersionMutation,
    deleteCriterionId,
    deleteMutation,
    deleteVersionBlocked,
    deleteVersionMutation,
    detailing,
    formSync,
    handleActivateVersion,
    handleDeactivateVersion,
    handleSelectCommentTarget,
    isCommentsOpen,
    isEditable,
    isOwner,
    isRequestAccessOpen,
    isShareModalOpen,
    previewing,
    publish,
    publishMutation,
    queryClient,
    remove,
    removeSelectedVersion,
    selectedRuleSet,
    selectedRuleSetId,
    selectedVersion,
    setActiveCommentTarget,
    setDeactivateBlockedData,
    setDeleteCriterionId,
    setDeleteVersionBlocked,
    setDetailing,
    setEditing,
    setIsCommentsOpen,
    setIsRequestAccessOpen,
    setIsShareModalOpen,
    setPreviewing,
    setShowActivateVersionConfirm,
    setShowCloneConfirmModal,
    setShowDeactivateVersionConfirm,
    setShowDeleteVersionConfirm,
    setShowEnglishBenchmarkModal,
    setShowPublishConfirm,
    showActivateVersionConfirm,
    showCloneConfirmModal,
    showDeactivateVersionConfirm,
    showDeleteVersionConfirm,
    showEnglishBenchmarkModal,
    showPublishConfirm,
    user,
    versions,
  } = vm;

  const pendingDeleteCriterion = deleteCriterionId
    ? criteria.find((item) => item.id === deleteCriterionId)
    : null;

  const versionDisplayLabel = selectedRuleSet?.name
    ? `${selectedRuleSet.name} - v${selectedVersion?.versionNumber}`
    : `phiên bản v${selectedVersion?.versionNumber}`;

  return (
    <>
      {previewing ? (
        <ScoringCriterionScoreExampleDialog
          criterion={previewing}
          onClose={() => setPreviewing(null)}
        />
      ) : null}

      {detailing ? (
        <ScoringCriterionDetailDrawer
          criterion={detailing}
          isEditable={isEditable}
          onClose={() => setDetailing(null)}
          onEdit={(criterion) => {
            setDetailing(null);
            setEditing(criterion);
          }}
        />
      ) : null}

      <ConfirmationModal
        isOpen={showCloneConfirmModal}
        onClose={() => setShowCloneConfirmModal(false)}
        variant="edit"
        title="Tạo phiên bản mới để chỉnh sửa"
        description={
          <>
            Bộ tiêu chí này đã được công bố. Để chỉnh sửa, hệ thống sẽ tạo một{' '}
            <strong>phiên bản mới</strong> dựa trên phiên bản hiện tại mà không làm ảnh hưởng đến
            phiên bản đang áp dụng.
          </>
        }
        note="Thay đổi trên phiên bản mới chỉ có hiệu lực chính thức sau khi bạn nhấn Công bố phiên bản."
        confirmText="Tạo phiên bản mới"
        isLoading={cloneMutation.isPending}
        onConfirm={async () => {
          setShowCloneConfirmModal(false);
          await clone();
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteCriterionId)}
        onClose={() => setDeleteCriterionId(null)}
        variant="danger"
        title="Xác nhận xóa tiêu chí"
        description={
          pendingDeleteCriterion
            ? `Xóa tiêu chí "${pendingDeleteCriterion.name}" và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác.`
            : 'Xóa tiêu chí này và toàn bộ quy tắc đi kèm? Thao tác này không thể hoàn tác.'
        }
        confirmText="Xóa tiêu chí"
        cancelText="Hủy bỏ"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteCriterionId) {
            void remove(deleteCriterionId);
          }
        }}
      />

      <ConfirmationModal
        isOpen={showDeleteVersionConfirm}
        onClose={() => setShowDeleteVersionConfirm(false)}
        variant="danger"
        title={
          versions.length <= 1 ? 'Xác nhận xóa phiên bản và bộ tiêu chí' : 'Xác nhận xóa phiên bản'
        }
        description={(() => {
          const usageNote =
            selectedVersion?.usage?.isInUse === false
              ? (selectedVersion.usage.endedCycleCount ?? 0) > 0
                ? 'Các đợt đã kết thúc dùng phiên bản này đã lưu bản chụp tiêu chí độc lập nên lịch sử đánh giá vẫn được giữ nguyên.'
                : 'Phiên bản này hiện chưa được gắn cho đợt xét tuyển hay dữ liệu liên kết nào.'
              : 'Thao tác này chỉ thực hiện được khi phiên bản chưa phát sinh dữ liệu liên kết.';
          return versions.length <= 1
            ? `Đây là phiên bản cuối cùng của bộ tiêu chí. Xóa phiên bản này cũng sẽ xóa bộ tiêu chí "${selectedRuleSet?.name}". ${usageNote} Thao tác này không thể hoàn tác.`
            : `Xóa phiên bản v${selectedVersion?.versionNumber} và toàn bộ tiêu chí, quy tắc đi kèm? ${usageNote} Thao tác này không thể hoàn tác.`;
        })()}
        confirmText={versions.length <= 1 ? 'Xóa phiên bản và bộ tiêu chí' : 'Xóa phiên bản'}
        isLoading={deleteVersionMutation.isPending}
        onConfirm={removeSelectedVersion}
      />

      <ScoringDeleteBlockedModal
        blocked={deleteVersionBlocked}
        onClose={() => setDeleteVersionBlocked(null)}
        onProceedDelete={() => {
          setDeleteVersionBlocked(null);
          void queryClient.invalidateQueries({
            queryKey: scoringQueryKeys.versions(selectedRuleSetId),
          });
          setShowDeleteVersionConfirm(true);
        }}
      />

      <ConfirmationModal
        isOpen={showDeactivateVersionConfirm}
        onClose={() => setShowDeactivateVersionConfirm(false)}
        variant="warning"
        title={
          deactivateConfirmIntent === 'delete'
            ? 'Dừng hoạt động bộ tiêu chí này để xóa'
            : `Dừng hoạt động ${versionDisplayLabel}?`
        }
        description={
          deactivateConfirmIntent === 'delete' ? (
            <div className="space-y-3">
              <p>
                {selectedRuleSet?.name
                  ? versionDisplayLabel
                  : `Phiên bản v${selectedVersion?.versionNumber}`}{' '}
                đang hoạt động. Bạn cần dừng hoạt động trước khi có thể xóa phiên bản này.
              </p>
              <p>
                Sau khi dừng, phiên bản sẽ không thể được sử dụng cho các chương trình hoặc đợt xét
                tuyển mới.
              </p>
            </div>
          ) : (
            'Dừng hoạt động phiên bản này sẽ ngăn không cho gán mới vào các chương trình hay đợt xét tuyển. Các đợt đã hoàn thành hoặc đã hủy vẫn giữ dữ liệu để tra cứu. Thao tác này chỉ áp dụng riêng cho phiên bản này, không làm dừng các phiên bản khác trong bộ tiêu chí.'
          )
        }
        note={
          deactivateConfirmIntent === 'delete' ? (
            <div className="flex items-center gap-2">
              <Info
                className="size-4 shrink-0 text-slate-500 dark:text-neutral-400"
                aria-hidden="true"
              />
              <span>Bạn sẽ được yêu cầu xác nhận xóa ở bước tiếp theo.</span>
            </div>
          ) : undefined
        }
        confirmText={deactivateConfirmIntent === 'delete' ? 'Dừng hoạt động' : 'Dừng phiên bản'}
        cancelText="Hủy"
        isLoading={deactivateVersionMutation.isPending}
        onConfirm={() => void handleDeactivateVersion(deactivateConfirmIntent === 'delete')}
      />

      <ConfirmationModal
        isOpen={showActivateVersionConfirm}
        onClose={() => setShowActivateVersionConfirm(false)}
        variant="success"
        title={`Kích hoạt lại phiên bản ${selectedVersion?.versionNumber}?`}
        description="Phiên bản này sẽ có thể được chọn để áp dụng cho các chương trình và đợt xét tuyển mới."
        confirmText="Kích hoạt lại"
        isLoading={activateVersionMutation.isPending}
        onConfirm={handleActivateVersion}
      />

      <ConfirmationModal
        isOpen={Boolean(deactivateBlockedData)}
        onClose={() => setDeactivateBlockedData(null)}
        onConfirm={() => setDeactivateBlockedData(null)}
        variant="warning"
        icon={<AlertCircle className="size-5" aria-hidden="true" />}
        maxWidth="md"
        closeOnBackdropClick
        showCancel={false}
        confirmText="Đóng"
        title="Không thể dừng hoạt động phiên bản"
        description={
          deactivateBlockedData ? (
            <>
              <strong className="font-semibold text-slate-900 dark:text-neutral-100">
                {versionDisplayLabel}
              </strong>{' '}
              hiện đang được sử dụng bởi{' '}
              <strong className="font-semibold text-slate-900 dark:text-neutral-100">
                {deactivateBlockedData.blockingCycleCount}
              </strong>{' '}
              đợt xét tuyển chưa kết thúc:
            </>
          ) : null
        }
      >
        {deactivateBlockedData ? (
          <div className="space-y-3">
            {deactivateBlockedData.cycles.length > 0 ? (
              <ul className="bg-drive-card max-h-64 divide-y divide-slate-200/70 overflow-y-auto rounded-2xl dark:divide-neutral-800 dark:bg-neutral-800/60">
                {deactivateBlockedData.cycles.map((cycle) => {
                  const statusMeta =
                    cycle.status === 'IN_PROGRESS'
                      ? {
                          label: 'Đang diễn ra',
                          dotClass: 'bg-emerald-500',
                          textClass: 'text-emerald-700 dark:text-emerald-400',
                        }
                      : cycle.status === 'DRAFT'
                        ? {
                            label: 'Bản nháp',
                            dotClass: 'bg-amber-500',
                            textClass: 'text-amber-700 dark:text-amber-400',
                          }
                        : {
                            label: cycle.status === 'PUBLISHED' ? 'Đã công bố' : cycle.status,
                            dotClass: 'bg-slate-400',
                            textClass: 'text-slate-500 dark:text-neutral-400',
                          };
                  const detailParts = [cycle.programName, cycle.academicYear].filter(Boolean);
                  return (
                    <li key={cycle.cycleId}>
                      <Link
                        href={`/dashboard/admission-cycles/${cycle.cycleId}`}
                        onClick={() => setDeactivateBlockedData(null)}
                        className="group hover:bg-surface-3/70 active:bg-surface-3 focus-visible:outline-drive-blue flex items-center justify-between gap-3 px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 dark:hover:bg-neutral-800 dark:active:bg-neutral-700/80"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="group-hover:text-drive-blue truncate text-sm font-semibold text-slate-900 transition-colors dark:text-neutral-100">
                            {cycle.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-neutral-400">
                            <span
                              className={`inline-flex items-center gap-1.5 font-medium ${statusMeta.textClass}`}
                            >
                              <span
                                aria-hidden="true"
                                className={`size-1.5 shrink-0 rounded-full ${statusMeta.dotClass}`}
                              />
                              {statusMeta.label}
                            </span>
                            {detailParts.map((part) => (
                              <span key={part} className="inline-flex items-center gap-1.5">
                                <span
                                  aria-hidden="true"
                                  className="text-slate-300 dark:text-neutral-600"
                                >
                                  ·
                                </span>
                                <span>{part}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                        {cycle.canReplace ? (
                          <span className="bg-drive-blue group-hover:bg-drive-blue-hover inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-white transition-colors">
                            <span>Thay tiêu chí</span>
                            <ArrowUpRight className="size-3.5" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="group-hover:text-drive-blue inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500 transition-colors dark:text-neutral-400">
                            <span>Xem đợt</span>
                            <ArrowUpRight className="size-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="bg-drive-card rounded-2xl px-4 py-3 text-xs leading-relaxed text-slate-600 dark:bg-neutral-800/60 dark:text-neutral-300">
                Không thể hiển thị danh sách chi tiết các đợt xét tuyển liên quan. Vui lòng kiểm tra
                tại mục Đợt xét tuyển.
              </div>
            )}
            <p className="text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
              Chỉ có thể dừng hoạt động phiên bản khi mọi đợt liên quan đã kết thúc hoặc đã đổi sang
              bộ tiêu chí khác (với đợt bản nháp).
            </p>
          </div>
        ) : null}
      </ConfirmationModal>

      <ConfirmationModal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        variant="success"
        title="Xác nhận công bố phiên bản"
        description={`Công bố phiên bản ${selectedVersion?.versionNumber}? Sau khi công bố, cấu hình tiêu chí của phiên bản này sẽ được khóa chỉnh sửa để đảm bảo tính an toàn dữ liệu.`}
        note={
          formSync.unassignedCriteria.length > 0
            ? `Lưu ý: Có ${formSync.unassignedCriteria.length} tiêu chí chưa gán lên mẫu đơn giấy (${formSync.unassignedCriteria.map((c) => c.name).join(', ')}). Nếu đây là chủ đích, bạn vẫn có thể công bố.`
            : 'Nếu cần thay đổi sau khi công bố, bạn có thể tạo một phiên bản mới bất kỳ lúc nào.'
        }
        confirmText="Xác nhận công bố"
        isLoading={publishMutation.isPending}
        onConfirm={publish}
      />

      {selectedRuleSet && !isSystemTemplate ? (
        <>
          <ScoringRuleSetShareModal
            ruleSetId={selectedRuleSet.id}
            isOpen={isShareModalOpen}
            onClose={() => {
              setIsShareModalOpen(false);
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                if (url.searchParams.has('modal') || url.searchParams.has('openShare')) {
                  url.searchParams.delete('modal');
                  url.searchParams.delete('openShare');
                  replaceWorkspaceUrl(`${url.pathname}${url.search}`);
                }
              }
            }}
            canManageSharing={canManageSharing}
          />
          <RequestAccessDialog
            ruleSetId={selectedRuleSet.id}
            ruleSetName={selectedRuleSet.name}
            isOpen={isRequestAccessOpen}
            onClose={() => setIsRequestAccessOpen(false)}
            alreadyCanComment={canCommentRuleSet}
          />
          <ScoringCommentsSidebar
            ruleSetId={selectedRuleSet.id}
            isOpen={isCommentsOpen}
            onClose={() => setIsCommentsOpen(false)}
            canComment={canCommentRuleSet}
            isOwnerOrAdmin={isOwner || (user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') ?? false)}
            currentUserId={user?.id}
            activeTarget={activeCommentTarget}
            onClearActiveTarget={() => setActiveCommentTarget(null)}
            onSelectTarget={handleSelectCommentTarget}
          />
        </>
      ) : null}

      <EnglishBenchmarkModal
        isOpen={showEnglishBenchmarkModal}
        onClose={() => setShowEnglishBenchmarkModal(false)}
      />
    </>
  );
}
