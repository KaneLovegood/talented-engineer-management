'use client';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { ScoringDeleteBlockedModal } from '@/features/scoring/components/scoring-criteria/dialogs/scoring-delete-blocked-modal';
import { ScoringRuleSetShareModal } from '@/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal';
import type {
  ScoringDeleteBlockedState,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';

import { getRuleSetCardStatus, type RuleSetCardStatus } from './scoring-criteria-labels';

function getStatusChangeDescription(
  change: { ruleSet: ScoringRuleSet; nextStatus: RuleSetCardStatus } | null,
): string {
  if (!change) {
    return '';
  }
  const versionNum = change.ruleSet.latestVersion?.versionNumber ?? 1;
  const name = change.ruleSet.name;
  if (change.nextStatus === 'INACTIVE') {
    return `Dừng hoạt động phiên bản ${versionNum} của “${name}”? Phiên bản này sẽ không được dùng cho cấu hình chương trình mới.`;
  }
  if (getRuleSetCardStatus(change.ruleSet) === 'DRAFT') {
    return `Công bố phiên bản ${versionNum} của “${name}”? Phiên bản này sẽ có thể sử dụng cho cấu hình chương trình.`;
  }
  return `Kích hoạt lại phiên bản ${versionNum} của “${name}”? Phiên bản này sẽ có thể được dùng cho cấu hình chương trình mới.`;
}

function getStatusConfirmText(
  change: { ruleSet: ScoringRuleSet; nextStatus: RuleSetCardStatus } | null,
): string {
  if (!change) {
    return 'Xác nhận';
  }
  if (change.nextStatus === 'INACTIVE') {
    return 'Dừng hoạt động';
  }
  return getRuleSetCardStatus(change.ruleSet) === 'DRAFT' ? 'Công bố' : 'Kích hoạt';
}

interface RuleSetManagerModalsProps {
  cloneConfirm: { ruleSet: ScoringRuleSet; versionId?: string } | null;
  deleteBlocked: ScoringDeleteBlockedState | null;
  deleteConfirm: { ruleSet: ScoringRuleSet } | null;
  deleteVersionConfirm: {
    ruleSet: ScoringRuleSet;
    version: NonNullable<ScoringRuleSet['latestVersion']>;
  } | null;
  isCloning: boolean;
  isDeletingRuleSet: boolean;
  isDeletingVersion: boolean;
  isUpdatingStatus: boolean;
  onCloseClone: () => void;
  onCloseDeleteBlocked: () => void;
  onCloseDeleteConfirm: () => void;
  onCloseDeleteVersion: () => void;
  onCloseShare?: () => void;
  onCloseStatusChange: () => void;
  onConfirmClone: (ruleSetId: string, versionId?: string) => void;
  onConfirmDeleteRuleSet: () => Promise<void>;
  onConfirmDeleteVersion: () => Promise<void>;
  onConfirmStatusChange: () => Promise<void>;
  onProceedDeleteFromBlocked?: () => void;
  pendingStatusChange: { ruleSet: ScoringRuleSet; nextStatus: RuleSetCardStatus } | null;
  shareRuleSet?: ScoringRuleSet | null;
}

export function RuleSetManagerModals({
  cloneConfirm,
  deleteBlocked,
  deleteConfirm,
  deleteVersionConfirm,
  isCloning,
  isDeletingRuleSet,
  isDeletingVersion,
  isUpdatingStatus,
  onCloseClone,
  onCloseDeleteBlocked,
  onCloseDeleteConfirm,
  onCloseDeleteVersion,
  onCloseShare,
  onCloseStatusChange,
  onConfirmClone,
  onConfirmDeleteRuleSet,
  onConfirmDeleteVersion,
  onConfirmStatusChange,
  onProceedDeleteFromBlocked,
  pendingStatusChange,
  shareRuleSet,
}: RuleSetManagerModalsProps) {
  const versionUsageKnownUnused = deleteVersionConfirm?.version.usage?.isInUse === false;

  return (
    <>
      <ConfirmationModal
        isOpen={Boolean(pendingStatusChange)}
        onClose={onCloseStatusChange}
        variant={pendingStatusChange?.nextStatus === 'INACTIVE' ? 'warning' : 'info'}
        title="Xác nhận thay đổi trạng thái"
        description={getStatusChangeDescription(pendingStatusChange)}
        confirmText={getStatusConfirmText(pendingStatusChange)}
        isLoading={isUpdatingStatus}
        onConfirm={onConfirmStatusChange}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteConfirm)}
        onClose={onCloseDeleteConfirm}
        variant="danger"
        title="Xác nhận xóa vĩnh viễn"
        description={
          deleteConfirm ? (
            <>
              Xóa vĩnh viễn bộ tiêu chí <strong>“{deleteConfirm.ruleSet.name}”</strong> cùng toàn bộ
              phiên bản và tiêu chí đi kèm? Thao tác này chỉ thực hiện được khi bộ tiêu chí chưa
              phát sinh dữ liệu liên kết và không thể hoàn tác.
            </>
          ) : null
        }
        confirmText="Xóa vĩnh viễn"
        isLoading={isDeletingRuleSet}
        onConfirm={onConfirmDeleteRuleSet}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteVersionConfirm)}
        onClose={onCloseDeleteVersion}
        variant="danger"
        title="Xác nhận xóa phiên bản"
        description={
          deleteVersionConfirm ? (
            <>
              Xóa vĩnh viễn <strong>phiên bản v{deleteVersionConfirm.version.versionNumber}</strong>{' '}
              của <strong>“{deleteVersionConfirm.ruleSet.name}”</strong> cùng toàn bộ tiêu chí và
              quy tắc đi kèm?{' '}
              {versionUsageKnownUnused
                ? (deleteVersionConfirm.version.usage?.endedCycleCount ?? 0) > 0
                  ? 'Các đợt đã kết thúc dùng phiên bản này đã lưu bản chụp tiêu chí độc lập nên lịch sử đánh giá vẫn được giữ nguyên.'
                  : 'Phiên bản này hiện chưa được gắn cho đợt xét tuyển hay dữ liệu liên kết nào.'
                : 'Thao tác này chỉ thực hiện được khi phiên bản chưa phát sinh dữ liệu liên kết.'}{' '}
              Thao tác này không thể hoàn tác.
            </>
          ) : null
        }
        confirmText="Xóa phiên bản"
        isLoading={isDeletingVersion}
        onConfirm={onConfirmDeleteVersion}
      />

      <ScoringDeleteBlockedModal
        blocked={deleteBlocked}
        onClose={onCloseDeleteBlocked}
        onProceedDelete={onProceedDeleteFromBlocked}
      />

      <ConfirmationModal
        isOpen={Boolean(cloneConfirm)}
        onClose={onCloseClone}
        variant="edit"
        title="Tạo phiên bản mới để chỉnh sửa"
        description={
          cloneConfirm ? (
            <>
              <strong>&quot;{cloneConfirm.ruleSet.name}&quot;</strong> đã được công bố và đang được
              sử dụng. Để chỉnh sửa, hệ thống sẽ tạo một <strong>phiên bản mới</strong> dựa trên
              phiên bản này mà không ảnh hưởng tới phiên bản đang áp dụng.
            </>
          ) : null
        }
        note="Bạn có muốn tạo phiên bản mới để bắt đầu chỉnh sửa tiêu chí?"
        confirmText="Tạo phiên bản mới"
        isLoading={isCloning}
        onConfirm={() => {
          if (cloneConfirm) {
            onConfirmClone(cloneConfirm.ruleSet.id, cloneConfirm.versionId);
          }
        }}
      />

      {shareRuleSet && onCloseShare ? (
        <ScoringRuleSetShareModal
          ruleSetId={shareRuleSet.id}
          isOpen
          onClose={onCloseShare}
          canManageSharing={
            shareRuleSet.accessScope === 'OWN' || shareRuleSet.accessScope === 'SYSTEM'
          }
        />
      ) : null}
    </>
  );
}
