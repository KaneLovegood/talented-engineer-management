'use client';

import { GraduationCap, Plus } from 'lucide-react';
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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Title */}
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="text-accent bg-accent-soft/60 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs"
        >
          <GraduationCap className="size-5" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Chương trình KSTN
        </h1>
      </div>

      {/* Right Actions: + Thêm chương trình + [ List | Grid ] Switch */}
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
            className="shadow-2xs"
          >
            <Plus className="size-4" />
            <span>Thêm chương trình</span>
          </Button>
        )}

        <ViewModeSwitch
          label="Chế độ hiển thị chương trình"
          value={viewMode}
          onChange={onViewModeChange}
          className="hidden sm:flex"
        />
      </div>
    </div>
  );
}
