'use client';

import { Eye, MoreVertical, Pencil, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { Faculty } from '@/features/departments/types/departments.types';

interface FacultiesActionMenuProps {
  canDelete?: boolean;
  canManage: boolean;
  canManageMajors: boolean;
  faculty: Faculty;
  isOpen?: boolean;
  onDelete: (faculty: Faculty) => void;
  onEdit: (faculty: Faculty) => void;
  onOpenChange?: (open: boolean) => void;
  onViewDetail: (faculty: Faculty) => void;
}

export function FacultiesActionMenu({
  canDelete,
  canManage,
  canManageMajors,
  faculty,
  isOpen,
  onDelete,
  onEdit,
  onOpenChange,
  onViewDetail,
}: FacultiesActionMenuProps) {
  const canDeleteFaculty = canDelete ?? canManage;
  const canEditOrManageMajors = canManage || canManageMajors;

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
          aria-label={`Tùy chọn cho khoa ${faculty.name}`}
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
        <DropdownMenuItem
          onClick={(event) => {
            event.stopPropagation();
            onViewDetail(faculty);
          }}
        >
          <Eye className="size-4 text-slate-500" aria-hidden="true" />
          <span>Xem chi tiết</span>
        </DropdownMenuItem>

        {canEditOrManageMajors && (
          <DropdownMenuItem
            onClick={(event) => {
              event.stopPropagation();
              onEdit(faculty);
            }}
          >
            <Pencil className="size-4 text-slate-500" aria-hidden="true" />
            <span>{canManage ? 'Chỉnh sửa khoa & ngành' : 'Quản lý ngành trực thuộc'}</span>
          </DropdownMenuItem>
        )}

        {canDeleteFaculty && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              onClick={(event) => {
                event.stopPropagation();
                onDelete(faculty);
              }}
            >
              <Trash2 className="size-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>Xóa khoa</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
