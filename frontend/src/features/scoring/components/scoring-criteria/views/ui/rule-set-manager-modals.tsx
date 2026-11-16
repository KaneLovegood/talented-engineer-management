'use client';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import type {
  ScoringRuleSet,
  ScoringRuleSetBlockers,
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
  deleteBlocked: { ruleSet: ScoringRuleSet; blockers: ScoringRuleSetBlockers } | null;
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
  onCloseStatusChange: () => void;
  onConfirmClone: (ruleSetId: string, versionId?: string) => void;
  onConfirmDeleteRuleSet: () => Promise<void>;
  onConfirmDeleteVersion: () => Promise<void>;
  onConfirmStatusChange: () => Promise<void>;
  pendingStatusChange: { ruleSet: ScoringRuleSet; nextStatus: RuleSetCardStatus } | null;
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
  onCloseStatusChange,
  onConfirmClone,
  onConfirmDeleteRuleSet,
  onConfirmDeleteVersion,
  onConfirmStatusChange,
  pendingStatusChange,
}: RuleSetManagerModalsProps) {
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
        description="Xóa vĩnh viễn bộ tiêu chí nếu chưa được gắn cho chương trình hay đợt xét tuyển nào. Thao tác này không thể hoàn tác."
        confirmText="Xóa vĩnh viễn"
        isLoading={isDeletingRuleSet}
        onConfirm={onConfirmDeleteRuleSet}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteVersionConfirm)}
        onClose={onCloseDeleteVersion}
        variant="danger"
        title="Xác nhận xóa phiên bản"
        description={`Xóa vĩnh viễn phiên bản ${deleteVersionConfirm?.version.versionNumber} và toàn bộ tiêu chí, quy tắc đi kèm? Phiên bản này chưa được gắn cho chương trình hay đợt xét tuyển nào. Thao tác này không thể hoàn tác.`}
        confirmText="Xóa phiên bản"
        isLoading={isDeletingVersion}
        onConfirm={onConfirmDeleteVersion}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteBlocked)}
        onClose={onCloseDeleteBlocked}
        variant="warning"
        title="Không thể xóa vĩnh viễn"
        description="Bộ tiêu chí đã được gắn cho chương trình, đợt xét tuyển hoặc có dữ liệu liên kết nên không thể xóa vĩnh viễn."
        cancelText="Quay lại"
        confirmText="Đóng"
        onConfirm={onCloseDeleteBlocked}
      >
        {deleteBlocked ? (
          <div className="bg-bg text-fg-muted rounded-xl p-3 text-xs">
            <p className="text-fg font-semibold">Dữ liệu liên kết được ghi nhận:</p>
            <ul className="text-fg-subtle mt-1.5 list-disc space-y-1 pl-4">
              {(deleteBlocked.blockers.programCycleCount ??
                deleteBlocked.blockers.evaluationCycleCount ??
                0) > 0 ? (
                <li>
                  {deleteBlocked.blockers.programCycleCount ??
                    deleteBlocked.blockers.evaluationCycleCount}{' '}
                  đợt xét chọn đang áp dụng
                </li>
              ) : null}
              {deleteBlocked.blockers.applicationCount > 0 ? (
                <li>{deleteBlocked.blockers.applicationCount} hồ sơ sinh viên đã đăng ký</li>
              ) : null}
              {deleteBlocked.blockers.externalRuleSourceReferenceCount > 0 ? (
                <li>
                  {deleteBlocked.blockers.externalRuleSourceReferenceCount} tiêu chí của bộ khác
                  đang kế thừa quy tắc
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </ConfirmationModal>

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
    </>
  );
}
