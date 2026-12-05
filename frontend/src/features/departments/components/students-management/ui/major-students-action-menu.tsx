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
import type { Student } from '@/features/departments/types/departments.types';

interface MajorStudentsActionMenuProps {
  canDelete?: boolean;
  canEdit?: boolean;
  canManage?: boolean;
  isOpen?: boolean;
  onDelete: (student: Student) => void;
  onEdit: (student: Student) => void;
  onOpenChange?: (open: boolean) => void;
  onView: (student: Student) => void;
  student: Student;
}

export function MajorStudentsActionMenu({
  canDelete,
  canEdit,
  canManage = false,
  isOpen,
  onDelete,
  onEdit,
  onOpenChange,
  onView,
  student,
}: MajorStudentsActionMenuProps) {
  const allowEdit = canEdit ?? canManage;
  const allowDelete = canDelete ?? canManage;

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
          aria-label={`Tùy chọn cho sinh viên ${student.fullName}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 data-[popup-open]:bg-slate-200/80 data-[popup-open]:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white dark:data-[popup-open]:bg-neutral-700"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
      </SimpleTooltip>

      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-52 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1f20]"
      >
        <DropdownMenuItem
          onClick={(event) => {
            event.stopPropagation();
            onView(student);
          }}
          className="rounded-xl px-3 py-2 text-xs sm:text-sm"
        >
          <Eye className="text-drive-blue size-4 shrink-0 dark:text-blue-300" aria-hidden="true" />
          <span>Xem thông tin</span>
        </DropdownMenuItem>

        {allowEdit ? (
          <DropdownMenuItem
            onClick={(event) => {
              event.stopPropagation();
              onEdit(student);
            }}
            className="rounded-xl px-3 py-2 text-xs sm:text-sm"
          >
            <Pencil
              className="size-4 shrink-0 text-slate-500 dark:text-neutral-400"
              aria-hidden="true"
            />
            <span>Chỉnh sửa</span>
          </DropdownMenuItem>
        ) : null}

        {allowDelete ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              onClick={(event) => {
                event.stopPropagation();
                onDelete(student);
              }}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              <Trash2 className="size-4 shrink-0" aria-hidden="true" />
              <span>Xóa sinh viên</span>
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
