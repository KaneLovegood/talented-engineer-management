'use client';

import { ChevronDown, ClipboardList, Layers, Plus } from 'lucide-react';

import { Button, buttonVariants } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type ViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import { cn } from '@/lib/utils';

interface ScoringCriteriaPageHeaderProps {
  canCreate?: boolean;
  canManageSystemTemplates: boolean;
  isSystemTemplatesView?: boolean;
  onCreate?: () => void;
  onCreateSystemTemplate: () => void;
  onViewModeChange: (mode: ViewMode) => void;
  viewMode: ViewMode;
}

export function ScoringCriteriaPageHeader({
  canCreate = false,
  canManageSystemTemplates,
  isSystemTemplatesView = false,
  onCreate,
  onCreateSystemTemplate,
  onViewModeChange,
  viewMode,
}: ScoringCriteriaPageHeaderProps) {
  const renderPrimaryAction = () => {
    if (isSystemTemplatesView) {
      if (!canManageSystemTemplates) {
        return null;
      }
      return (
        <Button
          type="button"
          variant="drive-primary"
          shape="pill"
          size="pill-sm"
          onClick={onCreateSystemTemplate}
          title="Tạo mẫu hệ thống mới"
          aria-label="Tạo mẫu hệ thống mới"
          className="shadow-2xs"
        >
          <Plus className="size-4" />
          <span>Tạo mẫu hệ thống</span>
        </Button>
      );
    }

    if (!canCreate) {
      return null;
    }

    if (canManageSystemTemplates) {
      return (
        <DropdownMenu>
          <DropdownMenuTrigger
            type="button"
            title="Tùy chọn tạo mới"
            aria-label="Tùy chọn tạo mới"
            className={cn(
              buttonVariants({ variant: 'drive-primary', shape: 'pill', size: 'pill-sm' }),
              'shadow-2xs',
            )}
          >
            <Plus className="size-4" />
            <span>Tạo mới</span>
            <ChevronDown className="size-3.5 opacity-80" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="end" className="w-56">
            <DropdownMenuLabel>Tùy chọn tạo mới</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onCreate?.()}>
              <Plus className="mr-2 size-4" />
              <span>Tạo bộ tiêu chí mới</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onCreateSystemTemplate}>
              <Layers className="mr-2 size-4" />
              <span>Tạo mẫu hệ thống</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }

    return (
      <Button
        type="button"
        variant="drive-primary"
        shape="pill"
        size="pill-sm"
        onClick={() => onCreate?.()}
        title="Tạo bộ tiêu chí mới"
        aria-label="Tạo bộ tiêu chí mới"
        className="shadow-2xs"
      >
        <Plus className="size-4" />
        <span>Thêm bộ tiêu chí</span>
      </Button>
    );
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      {/* Tiêu đề trang chuẩn Google Drive */}
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="text-accent bg-accent-soft/60 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs"
        >
          <ClipboardList className="size-5" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-neutral-100">
          Tiêu chí đánh giá
        </h1>
      </div>

      {/* Hành động bên phải: Nút tạo mới pill + [ List | Grid ] Switch */}
      <div className="flex items-center gap-2.5">
        {renderPrimaryAction()}

        <ViewModeSwitch
          label="Chế độ hiển thị bộ tiêu chí"
          value={viewMode}
          onChange={onViewModeChange}
          className="hidden sm:flex"
        />
      </div>
    </div>
  );
}
