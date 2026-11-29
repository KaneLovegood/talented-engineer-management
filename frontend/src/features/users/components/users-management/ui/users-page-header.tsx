'use client';

import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { type ViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';

interface UsersPageHeaderProps {
  canCreateUser: boolean;
  onOpenCreate: () => void;
  onViewModeChange: (mode: ViewMode) => void;
  viewMode: ViewMode;
}

export function UsersPageHeader({
  canCreateUser,
  onOpenCreate,
  onViewModeChange,
  viewMode,
}: UsersPageHeaderProps) {
  return (
    <div className="flex items-center gap-2.5">
      {canCreateUser && (
        <Button
          type="button"
          onClick={onOpenCreate}
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          title="Thêm tài khoản mới"
          aria-label="Thêm tài khoản mới"
          className="px-3 shadow-2xs sm:px-4"
        >
          <Plus className="size-4" />
          <span className="sm:hidden">Thêm</span>
          <span className="hidden sm:inline">Thêm tài khoản</span>
        </Button>
      )}

      <ViewModeSwitch
        label="Chế độ hiển thị tài khoản"
        value={viewMode}
        onChange={onViewModeChange}
        className="hidden sm:flex"
      />
    </div>
  );
}
