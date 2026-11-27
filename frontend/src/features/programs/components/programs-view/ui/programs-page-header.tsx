'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { ViewModeSwitch } from '@/components/ui/view-mode-switch';

interface ProgramsPageHeaderProps {
  canCreateProgram: boolean;
  onViewModeChange: (mode: 'list' | 'grid') => void;
  viewMode: 'list' | 'grid';
}

export function ProgramsPageHeader({
  canCreateProgram,
  onViewModeChange,
  viewMode,
}: ProgramsPageHeaderProps) {
  return (
    <div className="flex items-center gap-2.5">
      {canCreateProgram && (
        <Button
          nativeButton={false}
          render={<Link href="/dashboard/programs/new" />}
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          title="Thêm chương trình mới"
          aria-label="Thêm chương trình mới"
          className="px-3 shadow-2xs sm:px-4"
        >
          <Plus className="size-4" />
          <span className="sm:hidden">Thêm</span>
          <span className="hidden sm:inline">Thêm chương trình</span>
        </Button>
      )}

      <ViewModeSwitch
        label="Chế độ hiển thị chương trình"
        value={viewMode}
        onChange={onViewModeChange}
        className="hidden sm:flex"
      />
    </div>
  );
}
