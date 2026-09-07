'use client';

import {
  Calculator,
  Calendar,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Hash,
  ListFilter,
  Pencil,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CriterionPreviewDialog } from '@/features/scoring/components/scoring-criteria/dialogs/criterion-preview-dialog';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { CriterionScoringSummary } from './criterion-scoring-summary';

const FIELD_TYPE_LABELS: Record<string, string> = {
  text: 'Văn bản ngắn',
  textarea: 'Văn bản dài',
  number: 'Kiểu số',
  date: 'Ngày tháng',
  select: 'Danh sách chọn',
};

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
        <div className="max-w-2xl space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {index !== undefined && (
              <span className="font-mono text-xs font-bold text-slate-400">#{index + 1}</span>
            )}
            <h3 className="font-[family-name:var(--font-hanken)] text-base font-bold text-[#002b6b]">
              {criterion.name}
            </h3>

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
            <p className="line-clamp-2 text-xs text-[#434651]">{criterion.description}</p>
          )}
        </div>

        {/* Score Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg bg-[#f0f4ff] px-3 py-1 text-center">
            <div className="text-[10px] font-semibold text-[#62656f] uppercase">Điểm tối đa</div>
            <div className="text-sm font-bold text-[#002b6b]">{criterion.maxScore} đ</div>
          </div>

          {criterion.weight !== 1 && (
            <div className="rounded-lg bg-slate-100 px-3 py-1 text-center">
              <div className="text-[10px] font-semibold text-[#62656f] uppercase">Trọng số</div>
              <div className="text-sm font-bold text-[#191c1e]">&times;{criterion.weight}</div>
            </div>
          )}

          {criterion.fallbackScore > 0 && (
            <div className="rounded-lg bg-amber-50 px-3 py-1 text-center">
              <div className="text-[10px] font-semibold text-amber-800 uppercase">
                Điểm mặc định
              </div>
              <div className="text-sm font-bold text-amber-900">{criterion.fallbackScore} đ</div>
            </div>
          )}
        </div>
      </div>

      {/* Fields & Rules Summary */}
      <div className="mt-4 space-y-3 border-t border-[#f1f5f9] pt-3">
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
          <div className="space-y-4 rounded-xl border border-[#e2e8f0] bg-[#fcfdff] p-4">
            {/* Fields List */}
            <div>
              <div className="mb-2 text-[11px] font-bold text-[#62656f] uppercase">
                Các trường sinh viên nộp ({fields.length} trường):
              </div>
              {fields.length === 0 ? (
                <p className="text-xs text-slate-400">Không có trường thông tin nào.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {fields.map((f) => {
                    const typeLabel = FIELD_TYPE_LABELS[f.type] || f.type;
                    const val = f.validation;
                    const valDetails: string[] = [];
                    if (val) {
                      if (val.min !== undefined && val.max !== undefined) {
                        valDetails.push(`Khoảng: ${val.min} - ${val.max}`);
                      } else if (val.min !== undefined) {
                        valDetails.push(`Tối thiểu: ${val.min}`);
                      } else if (val.max !== undefined) {
                        valDetails.push(`Tối đa: ${val.max}`);
                      }
                      if (val.step) {
                        valDetails.push(`Bước nhảy: ${val.step}`);
                      }
                      if (val.integer) {
                        valDetails.push('Số nguyên');
                      }
                      if (val.minLength || val.maxLength) {
                        valDetails.push(
                          `Độ dài: ${val.minLength ?? 0} - ${val.maxLength ?? '∞'} ký tự`,
                        );
                      }
                    }

                    return (
                      <div
                        key={f.key}
                        className="flex flex-col justify-between rounded-lg border border-[#e2e8f0] bg-white p-2.5 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 font-bold text-[#191c1e]">
                            {f.type === 'number' && <Hash className="size-3.5 text-[#395ca5]" />}
                            {f.type === 'date' && <Calendar className="size-3.5 text-[#0b6b3e]" />}
                            {f.type === 'select' && (
                              <ListFilter className="size-3.5 text-[#d97706]" />
                            )}
                            {f.type === 'textarea' && (
                              <FileText className="size-3.5 text-[#62656f]" />
                            )}
                            {(!f.type || f.type === 'text') && (
                              <Type className="size-3.5 text-[#002b6b]" />
                            )}
                            <span className="text-xs">{f.label}</span>
                          </div>
                          {f.required ? (
                            <span className="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              Bắt buộc
                            </span>
                          ) : (
                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                              Tùy chọn
                            </span>
                          )}
                        </div>

                        <div className="mt-2 space-y-1 text-[11px] text-[#434651]">
                          <div className="flex items-center gap-1 text-[#62656f]">
                            <span>Loại dữ liệu:</span>
                            <span className="font-semibold text-[#191c1e]">{typeLabel}</span>
                          </div>

                          {f.placeholder && (
                            <p className="line-clamp-1 italic text-slate-500">
                              Gợi ý: &ldquo;{f.placeholder}&rdquo;
                            </p>
                          )}

                          {f.options && f.options.length > 0 && (
                            <p className="line-clamp-2 text-[10px] text-slate-600">
                              <span className="font-semibold">Tùy chọn:</span>{' '}
                              {f.options.join(', ')}
                            </p>
                          )}

                          {valDetails.length > 0 && (
                            <p className="text-[10px] text-slate-500">
                              {valDetails.join(' • ')}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Scoring Rules List */}
            <div>
              <div className="mb-2 text-[11px] font-bold text-[#62656f] uppercase">
                Quy tắc tính điểm tự động ({groups.length} nhóm):
              </div>
              <CriterionScoringSummary inputSchema={fields} scoring={criterion.scoring} />
            </div>

            {/* Additional Config Information */}
            <div className="rounded-xl border border-[#e2e8f0] bg-white p-3 shadow-2xs">
              <div className="mb-2 text-[11px] font-bold text-[#62656f] uppercase">
                Cấu hình đánh giá & Minh chứng:
              </div>
              <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2">
                  <span className="text-slate-500">Trọng số:</span>
                  <strong className="text-[#002b6b]">&times;{criterion.weight ?? 1}</strong>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2">
                  <span className="text-slate-500">Điểm mặc định:</span>
                  <strong className="text-[#002b6b]">{criterion.fallbackScore ?? 0} đ</strong>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2">
                  <span className="text-slate-500">Minh chứng:</span>
                  <strong className="text-[#191c1e]">
                    {criterion.allowMultipleEvidence
                      ? 'Cho phép nộp nhiều file'
                      : 'Chỉ 1 file đính kèm'}
                  </strong>
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2">
                  <span className="text-slate-500">Loại tiêu chí:</span>
                  <strong
                    className={criterion.isMandatory ? 'text-rose-700' : 'text-[#002b6b]'}
                  >
                    {criterion.isMandatory ? 'Tiêu chí bắt buộc' : 'Tiêu chí cộng thêm'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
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
              className="h-8 gap-1.5 border-rose-200 text-xs text-rose-600 hover:border-rose-300 hover:bg-rose-50"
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
