'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  MaterialEditIcon,
  MaterialMoreVertIcon,
  MaterialPersonRemoveIcon,
  MaterialSwapHorizIcon,
  MaterialVisibilityIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ClassStudent } from '@/features/programs/types/programs.types';

export interface ProgramClassStudentActionsProps {
  canManageStudents: boolean;
  hasCandidate: boolean;
  hasOtherClasses: boolean;
  isActionsVisible?: boolean;
  onEdit: (student: ClassStudent) => void;
  onInspect: (student: ClassStudent) => void;
  onMove: (student: ClassStudent) => void;
  onOpenChange?: (open: boolean) => void;
  onRemove: (student: ClassStudent) => void;
  showQuickActions?: boolean;
  student: ClassStudent;
}

const QUICK_BTN_CLASS =
  'flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white';

/**
 * Unified action cluster for class student rows and cards, matching `CriterionRowActions`
 * (hover-reveal quick buttons + always-accessible 3-dot Google Drive menu).
 */
export function ProgramClassStudentActions({
  canManageStudents,
  hasCandidate,
  hasOtherClasses,
  isActionsVisible = false,
  onEdit,
  onInspect,
  onMove,
  onOpenChange,
  onRemove,
  showQuickActions = true,
  student,
}: ProgramClassStudentActionsProps) {
  const inspectLabel = hasCandidate ? 'Xem hồ sơ ứng viên' : 'Xem hồ sơ';

  return (
    <div className="flex shrink-0 items-center justify-end gap-0.5">
      {showQuickActions ? (
        <div
          className={`flex items-center gap-0.5 transition-opacity duration-150 ${
            isActionsVisible
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100'
          }`}
        >
          <SimpleTooltip content={inspectLabel}>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onInspect(student);
              }}
              aria-label={`${inspectLabel} ${student.name}`}
              className={QUICK_BTN_CLASS}
            >
              <MaterialVisibilityIcon className="size-4" />
            </button>
          </SimpleTooltip>

          {canManageStudents ? (
            <>
              <SimpleTooltip content="Sửa thông tin cơ bản">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onEdit(student);
                  }}
                  aria-label={`Sửa thông tin sinh viên ${student.name}`}
                  className={QUICK_BTN_CLASS}
                >
                  <MaterialEditIcon className="size-4" />
                </button>
              </SimpleTooltip>

              {hasOtherClasses ? (
                <SimpleTooltip content="Chuyển lớp khác">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onMove(student);
                    }}
                    aria-label={`Chuyển lớp cho sinh viên ${student.name}`}
                    className="hover:text-drive-blue flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-blue-50 dark:text-neutral-400 dark:hover:bg-blue-950/50 dark:hover:text-blue-300"
                  >
                    <MaterialSwapHorizIcon className="size-4" />
                  </button>
                </SimpleTooltip>
              ) : null}

              <SimpleTooltip content="Bỏ khỏi lớp">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(student);
                  }}
                  aria-label={`Bỏ sinh viên ${student.name} khỏi lớp`}
                  className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                >
                  <MaterialPersonRemoveIcon className="size-4" />
                </button>
              </SimpleTooltip>
            </>
          ) : null}
        </div>
      ) : null}

      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger
          type="button"
          title="Thao tác khác"
          aria-label={`Thao tác cho sinh viên ${student.name}`}
          onClick={(event) => event.stopPropagation()}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 data-[popup-open]:bg-slate-200/80 data-[popup-open]:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white dark:data-[popup-open]:bg-neutral-700"
        >
          <MaterialMoreVertIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="bottom"
          align="end"
          className="w-52 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1f20]"
        >
          <DropdownMenuItem
            onClick={() => onInspect(student)}
            className="rounded-xl px-3 py-2 text-xs sm:text-sm"
          >
            <MaterialVisibilityIcon className="text-drive-blue size-4 dark:text-blue-300" />
            <span>{inspectLabel}</span>
          </DropdownMenuItem>

          {canManageStudents ? (
            <>
              <DropdownMenuItem
                onClick={() => onEdit(student)}
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                <MaterialEditIcon className="size-4 text-slate-500 dark:text-neutral-400" />
                <span>Sửa thông tin</span>
              </DropdownMenuItem>

              {hasOtherClasses ? (
                <DropdownMenuItem
                  onClick={() => onMove(student)}
                  className="rounded-xl px-3 py-2 text-xs sm:text-sm"
                >
                  <MaterialSwapHorizIcon className="size-4 text-slate-500 dark:text-neutral-400" />
                  <span>Chuyển lớp khác</span>
                </DropdownMenuItem>
              ) : null}

              <DropdownMenuSeparator />
              <DropdownMenuItem
                destructive
                onClick={() => onRemove(student)}
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                <MaterialPersonRemoveIcon className="size-4" />
                <span>Bỏ khỏi lớp</span>
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
