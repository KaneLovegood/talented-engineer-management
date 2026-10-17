'use client';

import { AlertTriangle, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import React from 'react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatKstnYear } from '@/features/achievements/components/achievement-detail-modal';
import { AchievementFileChips } from '@/features/achievements/components/achievement-file-chips';
import type {
  AchievementEvidence,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { cleanAchievementTitle } from '@/features/achievements/utils/clean-achievement-title';

export interface AchievementTableRowProps {
  achievement: StudentAchievement;
  canDelete: boolean;
  canUpdate: boolean;
  index: number;
  isBusy: boolean;
  loadingPreviewId: string | null;
  onDelete: () => void;
  onDownload: (ev: AchievementEvidence) => void;
  onEdit: () => void;
  onPreview: (ev: AchievementEvidence) => void;
  onSelect: () => void;
}

export function AchievementTableRow({
  achievement,
  canDelete,
  canUpdate,
  index,
  isBusy,
  loadingPreviewId,
  onDelete,
  onDownload,
  onEdit,
  onPreview,
  onSelect,
}: AchievementTableRowProps) {
  const submissionDate = achievement.submittedAt || achievement.createdAt;
  const formattedSubmissionDate = submissionDate
    ? new Intl.DateTimeFormat('vi-VN').format(new Date(submissionDate))
    : '—';

  return (
    <tr onClick={onSelect} className="group bg-surface cursor-pointer">
      {/* # Column */}
      <td className="px-3.5 py-4 text-center align-middle font-mono text-xs text-slate-400">
        {index + 1}
      </td>

      {/* Tên minh chứng + Tag Loại minh chứng gộp */}
      <td className="px-4 py-3.5 align-middle">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-slate-900">
              {cleanAchievementTitle(
                achievement.title && achievement.title !== 'Thành tích'
                  ? achievement.title
                  : achievement.achievementType?.name || achievement.title,
                achievement.numericValue,
              )}
            </span>
          </div>

          {achievement.reviewerComment && (
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-amber-800">
              <AlertTriangle className="size-3 shrink-0 text-amber-600" />
              <span className="truncate" title={achievement.reviewerComment}>
                Phản hồi: {achievement.reviewerComment}
              </span>
            </div>
          )}
        </div>
      </td>

      {/* Năm KSTN */}
      <td className="px-4 py-3.5 align-middle text-xs font-semibold whitespace-nowrap text-slate-800">
        {formatKstnYear(achievement.achievementYear)}
      </td>

      {/* Ngày nộp */}
      <td className="px-4 py-3.5 align-middle text-xs whitespace-nowrap">
        <span className="font-medium text-slate-700">{formattedSubmissionDate}</span>
      </td>

      {/* Tệp minh chứng: Dùng FileChip */}
      <td className="w-[260px] px-4 py-3.5 align-middle">
        <AchievementFileChips
          evidence={achievement.evidence}
          onPreview={onPreview}
          onDownload={onDownload}
          loadingPreviewId={loadingPreviewId}
          onViewAll={onSelect}
        />
      </td>

      {/* Thao tác: Overflow Menu ⋮ */}
      <td className="px-4 py-3.5 text-right align-middle">
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              onClick={(e) => e.stopPropagation()}
              className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 data-[state=open]:bg-slate-100 data-[state=open]:text-slate-900"
              title="Thao tác"
            >
              <MoreVertical className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" className="w-44">
              {canUpdate && (
                <DropdownMenuItem
                  disabled={isBusy}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit();
                  }}
                >
                  <Pencil className="mr-2 size-3.5 text-blue-600" />
                  <span>Chỉnh sửa</span>
                </DropdownMenuItem>
              )}
              {canDelete && (
                <>
                  {canUpdate && <DropdownMenuSeparator />}
                  <DropdownMenuItem
                    destructive
                    disabled={isBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete();
                    }}
                  >
                    <Trash2 className="mr-2 size-3.5 text-rose-600" />
                    <span>Xóa thành tích</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </td>
    </tr>
  );
}
