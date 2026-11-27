'use client';

import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { type ViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';

interface TemplateLibraryPageHeaderProps {
  canCreateTemplate: boolean;
  onCreate: () => void;
  onViewModeChange: (mode: ViewMode) => void;
  viewMode: ViewMode;
}

export function TemplateLibraryPageHeader({
  canCreateTemplate,
  onCreate,
  onViewModeChange,
  viewMode,
}: TemplateLibraryPageHeaderProps) {
  return (
    <div className="flex items-center gap-2.5">
      {canCreateTemplate && (
        <Button
          type="button"
          onClick={onCreate}
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          title="Tạo mẫu mới"
          aria-label="Tạo mẫu mới"
          className="px-3 shadow-2xs sm:px-4"
        >
          <Plus className="size-4" />
          <span>Tạo mẫu</span>
        </Button>
      )}

      <ViewModeSwitch
        label="Chế độ hiển thị thư viện mẫu"
        value={viewMode}
        onChange={onViewModeChange}
        className="hidden sm:flex"
      />
    </div>
  );
}
