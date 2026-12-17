'use client';

import { useRouter } from 'next/navigation';
import React from 'react';

import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { FilePreviewModal } from '@/components/ui/file-preview-modal';
import { WarehousePickerModal } from '@/features/achievements/components/warehouse-picker-modal';
import { appendAchievementsToDraftSelections } from '@/features/achievements/lib/application-draft-append';
import type {
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { openOfficialCriterionForm } from '@/features/scoring/utils/criterion-preview';

interface AchievementSelectorModalsProps {
  canOmit: boolean;
  criterion: ActiveCycleCriterion;
  cycleId: string;
  existingDeclarations?: readonly StudentAchievement[];
  isMandatoryOmitBlockedOpen: boolean;
  isWarehouseModalOpen: boolean;
  onChange: (ids: string[]) => void;
  onCloseMandatoryOmitBlocked: () => void;
  onCloseOmission: () => void;
  onClosePreview: () => void;
  onCloseWarehouse: () => void;
  onDeclareNew: () => void;
  pendingOmissionId: string | null;
  previewFile: {
    fileId: string;
    originalName: string;
    url: string;
  } | null;
  selectedIds: string[];
}

export function AchievementSelectorModals({
  canOmit,
  criterion,
  cycleId,
  existingDeclarations = [],
  isMandatoryOmitBlockedOpen,
  isWarehouseModalOpen,
  onChange,
  onCloseMandatoryOmitBlocked,
  onCloseOmission,
  onClosePreview,
  onCloseWarehouse,
  onDeclareNew,
  pendingOmissionId,
  previewFile,
  selectedIds,
}: AchievementSelectorModalsProps) {
  const router = useRouter();

  return (
    <>
      <ConfirmationModal
        isOpen={canOmit && pendingOmissionId !== null && selectedIds.includes(pendingOmissionId)}
        onClose={onCloseOmission}
        onConfirm={() => {
          onChange([]);
          onCloseOmission();
        }}
        title="Bỏ tiêu chí khỏi lần nộp lại?"
        description={`Tiêu chí “${criterion.name}” sẽ không được gửi trong lần nộp lại này.`}
        confirmText="Bỏ tiêu chí"
        cancelText="Giữ lại"
      />

      <ConfirmationModal
        isOpen={isMandatoryOmitBlockedOpen}
        onClose={onCloseMandatoryOmitBlocked}
        onConfirm={() => {
          onCloseMandatoryOmitBlocked();
          onDeclareNew();
        }}
        variant="warning"
        closeOnBackdropClick
        title="Không thể bỏ nộp tiêu chí bắt buộc"
        description={
          <span>
            Tiêu chí <strong>“{criterion.name}”</strong> là tiêu chí bắt buộc nên bạn không được bỏ
            nộp minh chứng. Hãy nhấn nút <strong>“Nộp minh chứng mới”</strong> nếu cần thay đổi.
          </span>
        }
        confirmText="Nộp minh chứng mới"
        cancelText="Đóng"
      />

      <WarehousePickerModal
        criterion={criterion}
        cycleId={cycleId}
        existingDeclarations={existingDeclarations}
        hasSelectedAchievement={selectedIds.length > 0}
        isOpen={isWarehouseModalOpen}
        onClose={onCloseWarehouse}
        onDeclareNew={onDeclareNew}
        onOpenDeclarationWithPrefill={(compatibility, sourceItem, warehouseSaveMode) => {
          openOfficialCriterionForm({
            criterion,
            cycleId,
            returnHref: `${window.location.pathname}${window.location.search}`,
            navigate: (href) => router.push(href),
            criteriaVersionId: compatibility.criteriaVersionId,
            prefill: compatibility.prefill,
            sourceAchievementId: sourceItem.id,
            warehouseSaveMode,
            warehouseFileNames: Object.fromEntries(
              sourceItem.evidence.map((file) => [file.fileId, file.originalName]),
            ),
          });
        }}
        onSelectCreated={async (createdId) => {
          onChange([createdId]);
          await appendAchievementsToDraftSelections(cycleId, criterion.code, [createdId]);
        }}
        onSelectExisting={async (existingId) => {
          onChange([existingId]);
          await appendAchievementsToDraftSelections(cycleId, criterion.code, [existingId]);
        }}
        selectedIds={selectedIds}
      />

      <FilePreviewModal file={previewFile} onClose={onClosePreview} />
    </>
  );
}
