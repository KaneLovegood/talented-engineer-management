'use client';

import { Archive, Copy, Eye, MoreVertical, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';

import type { TemplateLibraryItem } from '../../../types/template-library.types';
import type { TemplateLibraryViewModel } from '../hooks/use-template-library-view';

interface TemplateLibraryActionMenuProps {
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  template: TemplateLibraryItem;
  vm: TemplateLibraryViewModel;
}

export function TemplateLibraryActionMenu({
  isOpen,
  onOpenChange,
  template,
  vm,
}: TemplateLibraryActionMenuProps) {
  const {
    canCopyTemplate,
    canDeleteTemplate,
    canManageTemplate,
    openCopy,
    openDetail,
    openEdit,
    setArchiving,
    setDeleting,
    setRestoring,
  } = vm;

  const canCopy = canCopyTemplate(template);
  const canManageItem = canManageTemplate(template);
  const copyLabel =
    template.templateType === 'CRITERIA' ? 'Tạo bộ tiêu chí từ mẫu' : 'Sao chép mẫu';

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
          aria-label={`Tùy chọn cho mẫu ${template.name}`}
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-300/80 hover:text-slate-900 active:bg-slate-400/80 data-[popup-open]:bg-slate-300/80 data-[popup-open]:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white dark:active:bg-slate-600 dark:data-[popup-open]:bg-slate-700"
        >
          <MoreVertical className="size-4" />
        </DropdownMenuTrigger>
      </SimpleTooltip>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-neutral-700 dark:bg-[#1e1f20]"
      >
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            openDetail(template);
          }}
        >
          <Eye className="text-accent size-4" aria-hidden="true" />
          <span>Xem chi tiết</span>
        </DropdownMenuItem>

        {canCopy && <DropdownMenuSeparator />}

        {canCopy && (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              openCopy(template);
            }}
          >
            <Copy className="size-4 text-slate-500" aria-hidden="true" />
            <span>{copyLabel}</span>
          </DropdownMenuItem>
        )}

        {canManageItem && <DropdownMenuSeparator />}

        {canManageItem && (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              openEdit(template);
            }}
          >
            <Pencil className="size-4 text-slate-600" aria-hidden="true" />
            <span>Chỉnh sửa mẫu</span>
          </DropdownMenuItem>
        )}

        {canManageItem &&
          (template.isActive ? (
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                setArchiving(template);
              }}
            >
              <Archive className="size-4 text-amber-600" aria-hidden="true" />
              <span>Ẩn mẫu</span>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                setRestoring(template);
              }}
            >
              <RotateCcw className="size-4 text-emerald-600" aria-hidden="true" />
              <span>Khôi phục mẫu</span>
            </DropdownMenuItem>
          ))}

        {canDeleteTemplate && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              onClick={(e) => {
                e.stopPropagation();
                setDeleting(template);
              }}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              <span>Xóa mẫu</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
