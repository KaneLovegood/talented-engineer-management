'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, CheckCircle2, ExternalLink, Layers, LoaderCircle, X } from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  type CycleCriteriaVersionOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { criteriaQueryOptions } from '@/features/scoring/hooks/scoring.queries';

function getPublicationScopeLabel(scope: string | null): string {
  if (scope === 'SECTOR') {
    return 'Nội bộ ngành';
  }
  if (scope === 'DEPARTMENT') {
    return 'Khoa / Viện';
  }
  return 'Toàn trường';
}

export interface CriteriaDetailModalProps {
  version: CycleCriteriaVersionOption | null;
  isOpen: boolean;
  isSelected?: boolean;
  onClose: () => void;
  onSelect?: (versionId: string) => void;
}

export function CriteriaDetailModal({
  version,
  isOpen,
  isSelected = false,
  onClose,
  onSelect,
}: CriteriaDetailModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const criteriaQuery = useQuery({
    ...criteriaQueryOptions(version?.id ?? ''),
    enabled: isOpen && Boolean(version?.id),
  });

  if (!isOpen || !version) {
    return null;
  }

  const criteria = criteriaQuery.data ?? [];
  const isLoading = criteriaQuery.isPending;
  const isError = criteriaQuery.isError;
  const totalMaxScore = criteria.reduce((sum, c) => sum + (c.maxScore ?? 0), 0);
  const scoringUrl = `/dashboard/scoring?ruleSetId=${version.scoringRuleSetId}&versionId=${version.id}`;

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex min-h-48 flex-col items-center justify-center p-8 text-center">
          <LoaderCircle className="text-accent size-6 animate-spin" />
          <p className="mt-3 text-xs font-medium text-slate-600">Đang tải danh sách tiêu chí...</p>
        </div>
      );
    }

    if (isError) {
      return (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs text-rose-700">
          Không thể tải danh sách tiêu chí. Vui lòng thử lại sau.
        </div>
      );
    }

    if (criteria.length === 0) {
      return (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-8 text-center">
          <Layers className="size-8 text-slate-400" />
          <p className="mt-2 text-xs font-semibold text-slate-700">
            Phiên bản này hiện chưa có tiêu chí nào.
          </p>
        </div>
      );
    }

    return (
      <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
          <thead className="table-header-brand sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-[11px] font-semibold tracking-wider text-slate-500 uppercase backdrop-blur-xs">
            <tr>
              <th scope="col" className="w-12 px-3.5 py-3 text-center">
                STT
              </th>
              <th scope="col" className="min-w-[200px] px-3.5 py-3">
                Tiêu chí
              </th>
              <th scope="col" className="w-28 px-3.5 py-3 text-center whitespace-nowrap">
                Tính chất
              </th>
              <th scope="col" className="w-28 px-3.5 py-3 text-right whitespace-nowrap">
                Điểm tối đa
              </th>
              <th scope="col" className="w-24 px-3.5 py-3 text-center whitespace-nowrap">
                Trọng số
              </th>
              <th scope="col" className="w-28 px-3.5 py-3 text-center whitespace-nowrap">
                Minh chứng
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {criteria.map((criterion, index) => (
              <tr key={criterion.id} className="bg-white transition-colors hover:bg-slate-50/60">
                <td className="px-3.5 py-3 text-center text-xs text-slate-400">{index + 1}</td>
                <td className="px-3.5 py-3">
                  <div className="flex flex-col gap-0.5">
                    <p className="font-semibold text-slate-900">{criterion.name}</p>
                    {criterion.description && (
                      <p className="line-clamp-2 text-xs text-slate-500">{criterion.description}</p>
                    )}
                  </div>
                </td>
                <td className="px-3.5 py-3 text-center whitespace-nowrap">
                  {criterion.isMandatory ? (
                    <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-600/10 ring-inset">
                      Bắt buộc
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-500/10 ring-inset">
                      Tự chọn
                    </span>
                  )}
                </td>
                <td className="px-3.5 py-3 text-right font-mono text-xs font-semibold whitespace-nowrap text-slate-900 tabular-nums sm:text-sm">
                  {criterion.maxScore}{' '}
                  <span className="font-sans text-xs font-normal text-slate-400">đ</span>
                </td>
                <td className="px-3.5 py-3 text-center font-mono text-xs font-medium whitespace-nowrap text-slate-700 tabular-nums sm:text-sm">
                  {criterion.weight ?? 1}
                </td>
                <td className="px-3.5 py-3 text-center whitespace-nowrap">
                  <span className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {criterion.allowMultipleEvidence ? 'Nhiều tệp' : '1 tệp'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="criteria-detail-modal-title"
      className="animate-in fade-in bg-fg/45 fixed inset-0 z-50 grid place-items-center p-3 backdrop-blur-xs duration-150 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-in zoom-in-95 border-line bg-surface flex max-h-[calc(100dvh-2rem)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl duration-150 sm:max-h-[calc(100dvh-3rem)]"
      >
        {/* Header */}
        <header className="border-line flex items-start justify-between gap-4 border-b bg-white px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-xl">
              <BookOpenCheck aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="criteria-detail-modal-title"
                  className="text-accent truncate text-base font-bold sm:text-lg"
                >
                  {version.name}
                </h2>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                  v{version.versionNumber}
                </span>
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                  {REVIEW_CYCLE_TYPE_LABELS[version.templateKind]}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {version.criterionCount} tiêu chí đánh giá
                {version.publicationScope && (
                  <>
                    {' · Phạm vi: '}
                    <span className="font-medium text-slate-700">
                      {getPublicationScopeLabel(version.publicationScope)}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <SimpleTooltip content="Đi đến bộ tiêu chí (mở trong tab mới)" side="bottom">
              <a
                href={scoringUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Đi đến bộ tiêu chí (mở trong tab mới)"
                className="text-accent hover:bg-accent-soft inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white shadow-2xs transition-colors"
              >
                <ExternalLink className="size-4" />
              </a>
            </SimpleTooltip>
            <SimpleTooltip content="Đóng cửa sổ" side="bottom">
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng cửa sổ"
                className="grid size-9 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-5" />
              </button>
            </SimpleTooltip>
          </div>
        </header>

        {/* Content Body */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-5 sm:p-6">
          {/* Quick Metrics Bar */}
          <div className="mb-4 flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-4 py-3 text-xs text-slate-600 sm:text-sm">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Số lượng tiêu chí:</span>
              <span className="font-mono font-bold text-slate-900">
                {isLoading ? '...' : criteria.length}
              </span>
            </div>
            <div className="hidden h-3.5 w-px bg-slate-200 sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Tổng điểm tối đa:</span>
              <span className="font-mono font-bold text-slate-900">
                {isLoading ? '...' : `${totalMaxScore} đ`}
              </span>
            </div>
            <div className="hidden h-3.5 w-px bg-slate-200 sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Tiêu chí bắt buộc:</span>
              <span className="font-mono font-bold text-slate-900">
                {isLoading ? '...' : criteria.filter((c) => c.isMandatory).length}
              </span>
            </div>
            <div className="hidden h-3.5 w-px bg-slate-200 sm:block" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500">Tiêu chí tự chọn:</span>
              <span className="font-mono font-bold text-slate-900">
                {isLoading ? '...' : criteria.filter((c) => !c.isMandatory).length}
              </span>
            </div>
          </div>

          {/* Criteria List / Table */}
          {renderContent()}
        </div>

        {/* Footer */}
        <footer className="border-line flex items-center justify-between gap-3 border-t bg-slate-50/60 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <a
              href={scoringUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:text-accent-strong inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
            >
              <span>Xem cấu hình chi tiết tại Quản lý tiêu chí</span>
              <ExternalLink className="size-3" />
            </a>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Đóng
            </Button>
            {onSelect && !isSelected && (
              <Button
                type="button"
                onClick={() => {
                  onSelect(version.id);
                  onClose();
                }}
                className="bg-accent hover:bg-accent-strong h-9 px-4 text-xs font-semibold text-white shadow-xs"
              >
                Chọn bộ tiêu chí này
              </Button>
            )}
            {isSelected && (
              <span className="bg-accent-soft text-accent inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold">
                <CheckCircle2 className="size-4" /> Đang được chọn
              </span>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
