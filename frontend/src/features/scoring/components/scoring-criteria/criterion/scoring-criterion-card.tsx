'use client';

import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CriterionPreviewDialog } from '@/features/scoring/components/scoring-criteria/dialogs/criterion-preview-dialog';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { CriterionScoringSummary } from './criterion-scoring-summary';

export function ScoringCriterionCard({
  criterion,
  index,
  isBusy = false,
  isDraft,
  onDelete,
  onEdit,
  onPreview,
}: {
  criterion: EvaluationCriterion;
  index?: number;
  isBusy?: boolean;
  isDraft: boolean;
  onDelete: () => void;
  onEdit: () => void;
  onPreview: () => void;
}) {
  const { canDelete, canUpdate } = useRbac();
  const [isExpanded, setIsExpanded] = useState(false);
  const [showStudentPreview, setShowStudentPreview] = useState(false);

  const fields = criterion.inputSchema ?? [];
  const groups = criterion.scoring?.groups ?? [];

  return (
    <article className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-xs transition hover:border-[#002b6b]/40">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            {index !== undefined && (
              <span className="font-mono text-xs font-bold text-slate-400">
                #{index + 1}
              </span>
            )}
            <h3 className="font-[family-name:var(--font-hanken)] text-base font-bold text-[#002b6b]">
              {criterion.name}
            </h3>
            <span className="font-mono text-xs text-[#62656f]">({criterion.code})</span>

            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                criterion.isMandatory
                  ? 'bg-[#ffdad6] text-[#93000a]'
                  : 'bg-[#e9efff] text-[#002b6b]'
              }`}
            >
              {criterion.isMandatory ? 'Bắt buộc' : 'Tự chọn'}
            </span>

            {criterion.templateCode && (
              <span className="inline-flex items-center gap-1 rounded bg-[#d9e2ff] px-2 py-0.5 text-[10px] font-semibold text-[#002b6b]">
                <Sparkles className="size-2.5 text-amber-500" />
                Mẫu: {criterion.templateCode}
              </span>
            )}
          </div>

          {criterion.description && (
            <p className="text-xs text-[#434651] line-clamp-2">{criterion.description}</p>
          )}
        </div>

        {/* Score Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg bg-[#f0f4ff] px-3 py-1 text-center">
            <div className="text-[10px] uppercase font-semibold text-[#62656f]">Điểm tối đa</div>
            <div className="text-sm font-bold text-[#002b6b]">{criterion.maxScore} đ</div>
          </div>

          {criterion.weight !== 1 && (
            <div className="rounded-lg bg-slate-100 px-3 py-1 text-center">
              <div className="text-[10px] uppercase font-semibold text-[#62656f]">Trọng số</div>
              <div className="text-sm font-bold text-[#191c1e]">&times;{criterion.weight}</div>
            </div>
          )}

          {criterion.fallbackScore > 0 && (
            <div className="rounded-lg bg-amber-50 px-3 py-1 text-center">
              <div className="text-[10px] uppercase font-semibold text-amber-800">Điểm mặc định</div>
              <div className="text-sm font-bold text-amber-900">{criterion.fallbackScore} đ</div>
            </div>
          )}
        </div>
      </div>

      {/* Fields & Rules Summary */}
      <div className="mt-4 pt-3 border-t border-[#f1f5f9] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 text-[#434651]">
            <span>
              <strong>{fields.length}</strong> trường thu thập
            </span>
            <span>&bull;</span>
            <span>
              <strong>{groups.length}</strong> nhóm quy tắc chấm
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 text-[11px] font-semibold text-[#002b6b] hover:underline"
          >
            {isExpanded ? (
              <>
                Thu gọn chi tiết <ChevronUp className="size-3.5" />
              </>
            ) : (
              <>
                Xem cấu hình chi tiết <ChevronDown className="size-3.5" />
              </>
            )}
          </button>
        </div>

        {/* Expanded Details */}
        {isExpanded && (
          <div className="space-y-3 rounded-lg bg-[#fcfdff] p-3 border border-[#e2e8f0]">
            <div>
              <div className="text-[11px] font-bold text-[#62656f] uppercase mb-1">
                Các trường sinh viên nộp:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {fields.map((f) => (
                  <span
                    key={f.key}
                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] border border-[#e2e8f0] text-[#191c1e]"
                  >
                    <span className="font-medium">{f.label}</span>
                    <span className="text-slate-400 font-mono text-[10px]">({f.type})</span>
                    {f.required && <span className="text-rose-600 font-bold">*</span>}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-[#62656f] uppercase mb-1">
                Quy tắc tính điểm tự động:
              </div>
              <CriterionScoringSummary inputSchema={fields} scoring={criterion.scoring} />
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="mt-4 pt-3 border-t border-[#f1f5f9] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowStudentPreview(true)}
            className="h-8 gap-1.5 text-xs text-[#002b6b] hover:bg-[#e9efff]"
          >
            <Eye className="size-3.5" /> Xem form sinh viên
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPreview}
            className="h-8 gap-1.5 text-xs text-[#002b6b] hover:bg-[#e9efff]"
          >
            <Calculator className="size-3.5" /> Thử tính điểm
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {isDraft && canUpdate('CRITERIA') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={onEdit}
              className="h-8 gap-1.5 text-xs text-[#002b6b] hover:bg-[#f0f4ff]"
            >
              <Pencil className="size-3.5" /> Chỉnh sửa
            </Button>
          )}

          {isDraft && canDelete('CRITERIA') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={onDelete}
              className="h-8 gap-1.5 text-xs text-rose-600 hover:bg-rose-50 border-rose-200 hover:border-rose-300"
            >
              <Trash2 className="size-3.5" /> Xóa
            </Button>
          )}
        </div>
      </div>

      {/* Student Form Preview Dialog */}
      {showStudentPreview && (
        <CriterionPreviewDialog
          criterion={criterion}
          onClose={() => setShowStudentPreview(false)}
        />
      )}
    </article>
  );
}
