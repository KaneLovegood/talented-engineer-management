'use client';

import { Eye, Pencil, X } from 'lucide-react';
import React from 'react';
import { createPortal } from 'react-dom';

import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';

import { CriterionScoringSummary } from './criterion-scoring-summary';

interface ScoringCriterionDetailDrawerProps {
  criterion: EvaluationCriterion;
  isEditable?: boolean;
  onClose: () => void;
  onEdit?: (criterion: EvaluationCriterion) => void;
}

export function ScoringCriterionDetailDrawer({
  criterion,
  isEditable = true,
  onClose,
  onEdit,
}: ScoringCriterionDetailDrawerProps) {
  const titleId = React.useId();

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button
        type="button"
        aria-label="Đóng chi tiết tiêu chí"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="absolute top-0 right-0 flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Eye className="text-accent size-4 shrink-0" />
              <h2 id={titleId} className="text-fg truncate text-sm font-bold sm:text-base">
                {criterion.name}
              </h2>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {criterion.isMandatory ? (
                <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-600/10 ring-inset">
                  Bắt buộc
                </span>
              ) : (
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-500/10 ring-inset">
                  Không bắt buộc
                </span>
              )}
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {criterion.allowMultipleEvidence ? 'Nhiều tệp minh chứng' : '1 tệp minh chứng'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
          <dl className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <dt className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Điểm tối đa
                </dt>
                <dd className="text-fg mt-1 font-mono text-sm font-semibold tabular-nums">
                  {criterion.maxScore} đ
                </dd>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <dt className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Trọng số
                </dt>
                <dd className="text-fg mt-1 font-mono text-sm font-semibold tabular-nums">
                  {criterion.weight ?? 1}
                </dd>
              </div>
            </div>

            {criterion.description ? (
              <div>
                <dt className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Mô tả
                </dt>
                <dd className="text-fg mt-1.5 leading-relaxed whitespace-pre-wrap">
                  {criterion.description}
                </dd>
              </div>
            ) : null}
          </dl>

          <section className="space-y-2.5">
            <h3 className="text-fg text-sm font-semibold">Quy tắc chấm điểm</h3>
            <CriterionScoringSummary
              inputSchema={criterion.inputSchema}
              scoring={criterion.scoring}
            />
          </section>

          {criterion.inputSchema?.length ? (
            <section className="space-y-2.5">
              <h3 className="text-fg text-sm font-semibold">
                Trường dữ liệu ({criterion.inputSchema.length})
              </h3>
              <ul className="space-y-1.5">
                {criterion.inputSchema.map((field, index) => (
                  <li
                    key={field.key || index}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
                  >
                    <span className="min-w-0 wrap-anywhere">
                      {field.label || field.key || `Trường ${index + 1}`}
                    </span>
                    {field.type === 'number' && typeof field.validation?.step === 'number' && (
                      <span className="text-fg-muted tabular-nums">
                        Bước nhảy {field.validation.step}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          {isEditable && onEdit ? (
            <button
              type="button"
              onClick={() => onEdit(criterion)}
              className="bg-accent hover:bg-accent-strong inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors"
            >
              <Pencil className="size-3.5" />
              <span>Chỉnh sửa</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="border-line text-fg hover:bg-surface-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors"
          >
            Đóng
          </button>
        </footer>
      </aside>
    </div>,
    document.body,
  );
}
