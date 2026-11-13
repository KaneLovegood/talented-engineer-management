'use client';

import {
  CalendarPlus,
  Edit,
  Eye,
  LoaderCircle,
  MoreVertical,
  PauseCircle,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { ProgramSummary } from '@/features/programs/types/programs.types';

import type { ProgramsViewModel } from '../hooks/use-programs-view';

interface ProgramsActionMenuProps {
  isActive: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  program: ProgramSummary;
  vm: ProgramsViewModel;
}

export function ProgramsActionMenu({
  isActive,
  isOpen,
  onOpenChange,
  program,
  vm,
}: ProgramsActionMenuProps) {
  const router = useRouter();
  const { canCreateCycle, canDeleteProgram, canEditProgram, statusMutation } = vm;

  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <SimpleTooltip content="Thao tác khác">
        <DropdownMenuTrigger
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isOpen) {
              (e.currentTarget as HTMLElement)?.blur();
            }
          }}
          aria-label={`Tùy chọn cho chương trình ${program.name}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
        >
          <MoreVertical className="size-4" />
        </DropdownMenuTrigger>
      </SimpleTooltip>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg"
      >
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            router.push(`/dashboard/programs/${program.id}`);
          }}
        >
          <Eye className="size-4 text-slate-500" aria-hidden="true" />
          <span>Xem chi tiết</span>
        </DropdownMenuItem>
        {canEditProgram(program) && (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/dashboard/programs/${program.id}?edit=1`);
            }}
            title="Chỉnh sửa các thông tin của chương trình"
          >
            <Edit className="size-4 text-slate-500" aria-hidden="true" />
            <span>Chỉnh sửa chương trình</span>
          </DropdownMenuItem>
        )}
        {canEditProgram(program) && (
          <DropdownMenuItem
            disabled={statusMutation.isPending}
            title={
              isActive
                ? 'Tạm dừng chương trình — Ngừng tiếp nhận sinh viên và tạo đợt xét duyệt mới'
                : 'Kích hoạt lại chương trình — Cho phép mở các đợt xét duyệt và tiếp nhận sinh viên mới'
            }
            onClick={(e) => {
              e.stopPropagation();
              statusMutation.mutate({
                id: program.id,
                status: isActive ? 'INACTIVE' : 'ACTIVE',
              });
            }}
          >
            {statusMutation.isPending ? (
              <>
                <LoaderCircle className="size-4 animate-spin text-slate-400" aria-hidden="true" />
                <span>Đang cập nhật...</span>
              </>
            ) : isActive ? (
              <>
                <PauseCircle className="size-4 text-amber-600" aria-hidden="true" />
                <span>Tạm dừng chương trình</span>
              </>
            ) : (
              <>
                <PlayCircle className="size-4 text-emerald-600" aria-hidden="true" />
                <span>Kích hoạt chương trình</span>
              </>
            )}
          </DropdownMenuItem>
        )}
        {canCreateCycle(program) && (
          <DropdownMenuItem
            disabled={!isActive}
            onClick={(e) => {
              e.stopPropagation();
              router.push(`/dashboard/admission-cycles/new?programId=${program.id}`);
            }}
            title={
              isActive
                ? 'Tạo đợt xét tuyển hoặc đánh giá mới cho chương trình này'
                : 'Chỉ chương trình đang hoạt động mới được tạo đợt xét duyệt'
            }
          >
            <CalendarPlus className="text-primary size-4" aria-hidden="true" />
            <span>Thêm đợt xét duyệt</span>
          </DropdownMenuItem>
        )}
        {canDeleteProgram(program) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              disabled={isActive}
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/dashboard/programs/${program.id}?delete=1`);
              }}
              title={
                isActive
                  ? 'Chương trình đang hoạt động. Hãy tạm dừng chương trình trước khi xóa.'
                  : 'Xóa vĩnh viễn chương trình và toàn bộ dữ liệu liên quan'
              }
            >
              <Trash2 className="size-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>Xóa chương trình</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
