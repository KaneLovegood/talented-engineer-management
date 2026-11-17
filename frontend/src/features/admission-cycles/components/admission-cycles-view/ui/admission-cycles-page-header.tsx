'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { ViewModeSwitch } from '@/components/ui/view-mode-switch';

interface AdmissionCyclesPageHeaderProps {
  canCreateCycle: boolean;
  onViewModeChange: (mode: 'list' | 'grid') => void;
  viewMode: 'list' | 'grid';
}

export function AdmissionCyclesPageHeader({
  canCreateCycle,
  onViewModeChange,
  viewMode,
}: AdmissionCyclesPageHeaderProps) {
  return (
    <div className="flex items-center gap-2.5">
      {canCreateCycle && (
        <Button
          nativeButton={false}
          render={<Link href="/dashboard/admission-cycles/new" />}
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          title="Tạo đợt xét tuyển mới"
          aria-label="Tạo đợt xét tuyển mới"
          className="shadow-2xs"
        >
          <Plus className="size-4" />
          <span>Tạo đợt xét tuyển</span>
        </Button>
      )}

      <ViewModeSwitch
        label="Chế độ hiển thị đợt xét tuyển"
        value={viewMode}
        onChange={onViewModeChange}
        className="hidden sm:flex"
      />
    </div>
  );
}
