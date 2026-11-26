'use client';

import { ExternalLink, Eye, MessageSquare, MoreVertical, Pencil, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

export interface CriterionRowActionsProps {
  criterion: EvaluationCriterion;
  isActionsVisible?: boolean;
  isBusy?: boolean;
  isEditable?: boolean;
  onComment?: (criterion: EvaluationCriterion) => void;
  onDelete?: (criterionId: string) => void;
  onDetail?: (criterion: EvaluationCriterion) => void;
  onEdit: (criterion: EvaluationCriterion) => void;
  onOpenChange?: (open: boolean) => void;
  onPreview?: (criterion: EvaluationCriterion) => void;
  showQuickActions?: boolean;
}

export function CriterionRowActions({
  criterion,
  isActionsVisible = false,
  isBusy = false,
  isEditable = true,
  onComment,
  onDelete,
  onDetail,
  onEdit,
  onOpenChange,
  onPreview,
  showQuickActions = true,
}: CriterionRowActionsProps) {
  const handleInspect = () => (onDetail ? onDetail(criterion) : onEdit(criterion));

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {showQuickActions ? (
        <div
          className={`flex items-center gap-0.5 transition-opacity duration-150 ${
            isActionsVisible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <SimpleTooltip content="Xem chi tiết">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handleInspect();
              }}
              aria-label={`Xem chi tiết tiêu chí ${criterion.name}`}
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
            >
              <Eye className="size-4" aria-hidden="true" />
            </button>
          </SimpleTooltip>

          {onPreview ? (
            <SimpleTooltip content="Xem biểu mẫu">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onPreview(criterion);
                }}
                aria-label={`Xem biểu mẫu tiêu chí ${criterion.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
              >
                <ExternalLink className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          ) : null}

          {isEditable ? (
            <SimpleTooltip content="Chỉnh sửa">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onEdit(criterion);
                }}
                aria-label={`Chỉnh sửa tiêu chí ${criterion.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          ) : null}

          {onComment ? (
            <SimpleTooltip content="Bình luận tiêu chí này">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onComment(criterion);
                }}
                aria-label={`Bình luận tiêu chí ${criterion.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
              >
                <MessageSquare className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          ) : null}

          {isEditable && onDelete ? (
            <SimpleTooltip content="Xóa tiêu chí">
              <button
                type="button"
                disabled={isBusy}
                onClick={(event) => {
                  event.stopPropagation();
                  onDelete(criterion.id);
                }}
                aria-label={`Xóa tiêu chí ${criterion.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 disabled:cursor-not-allowed disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          ) : null}
        </div>
      ) : null}

      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger
          aria-label={`Thao tác cho tiêu chí ${criterion.name}`}
          title="Thao tác"
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end">
          <DropdownMenuItem onClick={handleInspect}>
            <Eye className="size-4" aria-hidden="true" />
            Xem chi tiết
          </DropdownMenuItem>

          {onPreview ? (
            <DropdownMenuItem onClick={() => onPreview(criterion)}>
              <ExternalLink className="size-4" aria-hidden="true" />
              Xem biểu mẫu
            </DropdownMenuItem>
          ) : null}

          {isEditable ? (
            <DropdownMenuItem onClick={() => onEdit(criterion)}>
              <Pencil className="size-4" aria-hidden="true" />
              Chỉnh sửa
            </DropdownMenuItem>
          ) : null}

          {onComment ? (
            <DropdownMenuItem onClick={() => onComment(criterion)}>
              <MessageSquare className="size-4" aria-hidden="true" />
              Nhận xét
            </DropdownMenuItem>
          ) : null}

          {isEditable && onDelete ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                destructive
                disabled={isBusy}
                onClick={() => onDelete(criterion.id)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Xóa tiêu chí
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
