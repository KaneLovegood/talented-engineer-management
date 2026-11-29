'use client';

import { MoreVertical, ShieldCheck, SlidersHorizontal } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { Lecturer } from '@/features/departments/types/departments.types';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';

interface FacultyLecturersActionMenuProps {
  canUpdateAccountPermissions: boolean;
  canUpdateCoordinator: boolean;
  coordinator?: CoordinatorDelegation;
  isOpen?: boolean;
  lecturer: Lecturer;
  onAssignCoordinator: (coordinator: CoordinatorDelegation) => void;
  onEditRole: (lecturer: Lecturer) => void;
  onOpenChange?: (open: boolean) => void;
}

export function FacultyLecturersActionMenu({
  canUpdateAccountPermissions,
  canUpdateCoordinator,
  coordinator,
  isOpen,
  lecturer,
  onAssignCoordinator,
  onEditRole,
  onOpenChange,
}: FacultyLecturersActionMenuProps) {
  const showAssignCoordinator =
    canUpdateCoordinator && lecturer.role === 'KSTN_PROGRAM_COORDINATOR';

  if (!canUpdateAccountPermissions && !showAssignCoordinator) {
    return null;
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <SimpleTooltip content="Thao tác khác">
        <DropdownMenuTrigger
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (isOpen) {
              (event.currentTarget as HTMLElement)?.blur();
            }
          }}
          aria-label={`Tùy chọn cho giảng viên ${lecturer.name}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
      </SimpleTooltip>

      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg"
      >
        {canUpdateAccountPermissions && (
          <DropdownMenuItem
            onClick={(event) => {
              event.stopPropagation();
              onEditRole(lecturer);
            }}
          >
            <ShieldCheck className="size-4 text-slate-500" aria-hidden="true" />
            <span>Phân quyền trực tiếp</span>
          </DropdownMenuItem>
        )}

        {showAssignCoordinator && (
          <DropdownMenuItem
            disabled={!coordinator}
            title={
              coordinator
                ? 'Phân công chương trình & tiêu chí'
                : 'Đang tải hoặc chưa có thông tin điều phối viên'
            }
            onClick={(event) => {
              event.stopPropagation();
              if (coordinator) {
                onAssignCoordinator(coordinator);
              }
            }}
          >
            <SlidersHorizontal className="size-4 text-slate-500" aria-hidden="true" />
            <span>Phân công chương trình</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
