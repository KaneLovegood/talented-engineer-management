'use client';

import { DriveAddButton } from '@/components/ui/drive-add-button';
import { type ViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';

interface CycleApplicationsFilterActionsProps {
  canShowPaperAdd: boolean;
  onOpenPaperDialog: () => void;
  onViewModeChange: (mode: ViewMode) => void;
  showViewModeSwitch: boolean;
  viewMode: ViewMode;
}

export function CycleApplicationsFilterActions({
  canShowPaperAdd,
  onOpenPaperDialog,
  onViewModeChange,
  showViewModeSwitch,
  viewMode,
}: CycleApplicationsFilterActionsProps) {
  if (!canShowPaperAdd && !showViewModeSwitch) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      {canShowPaperAdd && (
        <DriveAddButton
          label="Tiếp nhận hồ sơ giấy"
          tooltip="Ghi nhận hồ sơ nộp giấy tại Khoa"
          onClick={onOpenPaperDialog}
        />
      )}
      {showViewModeSwitch && (
        <ViewModeSwitch
          label="Chế độ hiển thị danh sách hồ sơ"
          value={viewMode}
          onChange={onViewModeChange}
          className="hidden md:flex"
        />
      )}
    </div>
  );
}
