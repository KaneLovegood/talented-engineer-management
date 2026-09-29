'use client';

import { Eye, Trash2 } from 'lucide-react';
import React from 'react';

import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

export interface ScoringCriteriaTableProps {
  criteria: EvaluationCriterion[];
  isBusy?: boolean;
  isEditable?: boolean;
  onEdit: (criterion: EvaluationCriterion) => void;
  onDelete?: (criterionId: string) => void;
  onPreview?: (criterion: EvaluationCriterion) => void;
}

export function ScoringCriteriaTable({
  criteria,
  isBusy = false,
  isEditable = true,
  onEdit,
  onDelete,
}: ScoringCriteriaTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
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
          {criteria.map((criterion, index) => (
            <tr key={criterion.id} className="bg-surface transition-colors hover:bg-slate-50/70">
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
              <td className="px-4 py-3.5 text-right whitespace-nowrap">
                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(criterion)}
                    title="Xem chi tiết & chỉnh sửa tiêu chí"
                    aria-label={`Xem chi tiết tiêu chí ${criterion.name}`}
                    className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                  >
                    <Eye className="size-4" />
                  </button>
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
          ))}
        </tbody>
      </table>
    </div>
  );
}
