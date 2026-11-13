'use client';

import { CalendarDays, Plus } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { ViewModeSwitch } from '@/components/ui/view-mode-switch';

interface AdmissionCyclesPageHeaderProps {
  canCreateCycle: boolean;
  onViewModeChange: (mode: 'list' | 'grid') => void;
  totalCycles: number;
  viewMode: 'list' | 'grid';
}

export function AdmissionCyclesPageHeader({
  canCreateCycle,
  onViewModeChange,
  totalCycles,
  viewMode,
}: AdmissionCyclesPageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Title + Count */}
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="text-accent bg-accent-soft/60 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs"
        >
          <CalendarDays className="size-5" />
        </div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Đợt xét tuyển KSTN
          </h1>
          <span
            title={`${totalCycles} đợt xét tuyển`}
            className="bg-accent-soft text-accent inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
          >
            {totalCycles}
          </span>
        </div>
      </div>

      {/* Right Actions: + Tạo đợt xét tuyển + [ List | Grid ] Switch */}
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
    </div>
  );
}
