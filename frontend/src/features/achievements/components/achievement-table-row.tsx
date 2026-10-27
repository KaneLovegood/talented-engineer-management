'use client';

import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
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
    <tr
      onClick={onSelect}
      className="group bg-surface cursor-pointer transition-colors hover:bg-slate-100/80"
    >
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

      {/* Thao tác */}
      <td
        className="px-4 py-3.5 text-right align-middle whitespace-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-end gap-1">
          {canUpdate && (
            <SimpleTooltip content="Chỉnh sửa">
              <button
                type="button"
                disabled={isBusy}
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                title="Chỉnh sửa"
                aria-label="Chỉnh sửa thành tích"
                className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-50"
              >
                <Pencil className="size-4" />
              </button>
            </SimpleTooltip>
          )}
          {canDelete && (
            <SimpleTooltip content="Xóa thành tích">
              <button
                type="button"
                disabled={isBusy}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                title="Xóa thành tích"
                aria-label="Xóa thành tích"
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:pointer-events-none disabled:opacity-50"
              >
                <Trash2 className="size-4" />
              </button>
            </SimpleTooltip>
          )}
        </div>
      </td>
    </tr>
  );
}
