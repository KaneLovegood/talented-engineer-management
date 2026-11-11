'use client';

import { Eye, MessageSquare, RotateCcw, Search, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

export interface ScoringCriteriaTableProps {
  criteria: EvaluationCriterion[];
  isBusy?: boolean;
  isEditable?: boolean;
  onEdit: (criterion: EvaluationCriterion) => void;
  onDelete?: (criterionId: string) => void;
  onPreview?: (criterion: EvaluationCriterion) => void;
  onDetail?: (criterion: EvaluationCriterion) => void;
  onComment?: (criterion: EvaluationCriterion) => void;
}

export function ScoringCriteriaTable({
  criteria,
  isBusy = false,
  isEditable = true,
  onEdit,
  onDelete,
  onPreview,
  onDetail,
  onComment,
}: ScoringCriteriaTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [mandatoryFilter, setMandatoryFilter] = useState<'ALL' | 'MANDATORY' | 'OPTIONAL'>('ALL');
  const [evidenceFilter, setEvidenceFilter] = useState<'ALL' | 'SINGLE' | 'MULTIPLE'>('ALL');

  const filteredCriteria = useMemo(() => {
    return criteria.filter((criterion) => {
      if (mandatoryFilter === 'MANDATORY' && !criterion.isMandatory) {
        return false;
      }
      if (mandatoryFilter === 'OPTIONAL' && criterion.isMandatory) {
        return false;
      }
      if (evidenceFilter === 'SINGLE' && criterion.allowMultipleEvidence) {
        return false;
      }
      if (evidenceFilter === 'MULTIPLE' && !criterion.allowMultipleEvidence) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = criterion.name.toLowerCase().includes(q);
        const matchDesc = (criterion.description || '').toLowerCase().includes(q);
        if (!matchName && !matchDesc) {
          return false;
        }
      }
      return true;
    });
  }, [criteria, searchQuery, mandatoryFilter, evidenceFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || mandatoryFilter !== 'ALL' || evidenceFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setMandatoryFilter('ALL');
    setEvidenceFilter('ALL');
  };

  return (
    <div className="flex flex-col">
      {/* Filter toolbar */}
      <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50/60 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative max-w-xs min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc mô tả tiêu chí..."
              className="focus:border-accent h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
            />
          </div>

          <select
            value={mandatoryFilter}
            onChange={(e) => setMandatoryFilter(e.target.value as any)}
            aria-label="Lọc theo tính bắt buộc"
            className="focus:border-accent h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none"
          >
            <option value="ALL">Tất cả bắt buộc</option>
            <option value="MANDATORY">Bắt buộc</option>
            <option value="OPTIONAL">Không bắt buộc</option>
          </select>

          <select
            value={evidenceFilter}
            onChange={(e) => setEvidenceFilter(e.target.value as any)}
            aria-label="Lọc theo số lượng minh chứng"
            className="focus:border-accent h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none"
          >
            <option value="ALL">Tất cả minh chứng</option>
            <option value="SINGLE">1 tệp minh chứng</option>
            <option value="MULTIPLE">Nhiều tệp minh chứng</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-accent flex cursor-pointer items-center gap-1 px-1 text-xs font-medium hover:underline"
            >
              <RotateCcw className="size-3" /> Xóa bộ lọc
            </button>
          )}
        </div>

        <span className="shrink-0 text-[11px] font-medium text-slate-500">
          Hiển thị {filteredCriteria.length} / {criteria.length} tiêu chí
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
          <thead className="table-header-brand border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-12 px-4 py-3 text-center">
                STT
              </th>
              <th scope="col" className="min-w-[240px] px-4 py-3">
                Tiêu chí
              </th>
              <th scope="col" className="w-32 px-4 py-3 text-right whitespace-nowrap">
                Điểm tối đa
              </th>
              <th scope="col" className="w-24 px-4 py-3 text-center whitespace-nowrap">
                Trọng số
              </th>
              <th scope="col" className="w-32 px-4 py-3 text-center whitespace-nowrap">
                Minh chứng
              </th>
              <th scope="col" className="w-28 px-4 py-3 text-right whitespace-nowrap">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredCriteria.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                  Không tìm thấy tiêu chí nào phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredCriteria.map((criterion, index) => (
                <tr
                  key={criterion.id}
                  id={`criterion-row-${criterion.id}`}
                  onClick={() => onEdit(criterion)}
                  className="bg-surface cursor-pointer transition-colors hover:bg-slate-100/80"
                >
                  {/* STT */}
                  <td className="px-4 py-3.5 text-center text-xs text-slate-400">{index + 1}</td>

                  {/* Tiêu chí */}
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(criterion)}
                          title="Xem chi tiết & chỉnh sửa tiêu chí"
                          className="hover:text-accent cursor-pointer text-left font-semibold text-slate-900 transition-colors hover:underline"
                        >
                          {criterion.name}
                        </button>
                        {criterion.isMandatory ? (
                          <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-600/10 ring-inset">
                            Bắt buộc
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-500/10 ring-inset">
                            Không bắt buộc
                          </span>
                        )}
                      </div>
                      {criterion.description && (
                        <p
                          className="line-clamp-1 text-xs text-slate-500"
                          title={criterion.description}
                        >
                          {criterion.description}
                        </p>
                      )}
                    </div>
                  </td>

                  {/* Điểm tối đa */}
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums sm:text-sm">
                      {criterion.maxScore}{' '}
                      <span className="font-sans text-xs font-normal text-slate-400">đ</span>
                    </span>
                  </td>

                  {/* Trọng số */}
                  <td className="px-4 py-3.5 text-center whitespace-nowrap">
                    <span className="font-mono text-xs font-medium text-slate-700 tabular-nums sm:text-sm">
                      {criterion.weight ?? 1}
                    </span>
                  </td>

                  {/* Minh chứng */}
                  <td className="px-4 py-3.5 text-center whitespace-nowrap">
                    <span className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {criterion.allowMultipleEvidence ? 'Nhiều tệp' : '1 tệp'}
                    </span>
                  </td>

                  {/* Thao tác */}
                  <td
                    className="px-4 py-3.5 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => (onDetail ? onDetail(criterion) : onEdit(criterion))}
                        title="Xem nhanh chi tiết tiêu chí"
                        aria-label={`Xem nhanh chi tiết tiêu chí ${criterion.name}`}
                        className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                      >
                        <Eye className="size-4" />
                      </button>
                      {onComment && (
                        <button
                          type="button"
                          onClick={() => onComment(criterion)}
                          title="Bình luận tiêu chí này"
                          aria-label={`Bình luận tiêu chí ${criterion.name}`}
                          className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                        >
                          <MessageSquare className="size-4" />
                        </button>
                      )}
                      {isEditable && onDelete && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDelete(criterion.id)}
                          title="Xóa tiêu chí"
                          aria-label={`Xóa tiêu chí ${criterion.name}`}
                          className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
