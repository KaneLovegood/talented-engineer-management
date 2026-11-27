'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { ViewModeSwitch } from '@/components/ui/view-mode-switch';
import { clearCycleCreateDraft } from '@/features/admission-cycles/components/admission-cycle-create/hooks/use-cycle-create-draft';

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
          render={<Link href="/dashboard/admission-cycles/new" onClick={clearCycleCreateDraft} />}
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          title="Tạo đợt xét tuyển mới"
          aria-label="Tạo đợt xét tuyển mới"
          className="px-3 shadow-2xs sm:px-4"
        >
          <Plus className="size-4" />
          <span className="sm:hidden">Tạo đợt</span>
          <span className="hidden sm:inline">Tạo đợt xét tuyển</span>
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
