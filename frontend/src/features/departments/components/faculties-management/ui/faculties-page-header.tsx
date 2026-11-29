'use client';

import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { type ViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';

interface FacultiesPageHeaderProps {
  canManage: boolean;
  onOpenCreate: () => void;
  onViewModeChange: (mode: ViewMode) => void;
  viewMode: ViewMode;
}

export function FacultiesPageHeader({
  canManage,
  onOpenCreate,
  onViewModeChange,
  viewMode,
}: FacultiesPageHeaderProps) {
  return (
    <div className="flex items-center gap-2.5">
      {canManage && (
        <Button
          type="button"
          onClick={onOpenCreate}
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          title="Thêm khoa mới"
          aria-label="Thêm khoa mới"
          className="px-3 shadow-2xs sm:px-4"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span className="sm:hidden">Thêm</span>
          <span className="hidden sm:inline">Thêm khoa mới</span>
        </Button>
      )}

      <ViewModeSwitch
        label="Chế độ hiển thị khoa"
        value={viewMode}
        onChange={onViewModeChange}
        className="hidden sm:flex"
      />
    </div>
  );
}
