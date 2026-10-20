'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BookOpenCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  FileText,
  Layers,
  LoaderCircle,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  reusableCriteriaQueryOptions,
  reusableSourceVersionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { ReusableSourceSummary } from '@/features/scoring/types/scoring.types';

import { ReusableCriteriaTable } from './reusable-criteria-table';
import { ReuseFormTemplatePreview } from './reuse-form-template-preview';

const TEMPLATE_KIND_LABELS: Record<string, { label: string; className: string }> = {
  ADMISSION: {
    label: 'Tuyển đầu vào',
    className: 'bg-sky-50 text-sky-700',
  },
  PROMOTION: {
    label: 'Xét chuyển giai đoạn',
    className: 'bg-purple-50 text-purple-700',
  },
  COMPLETION: {
    label: 'Xét tốt nghiệp',
    className: 'bg-amber-50 text-amber-700',
  },
};

interface ScoringCriteriaReuseAccordionItemProps {
  source: ReusableSourceSummary;
  isExpanded: boolean;
  onToggleExpand: () => void;
  targetVersionId: string;
  selectedCriterionIds: string[];
  onToggleSelectCriterion: (criterionId: string) => void;
  onSelectMultipleCriteria: (criterionIds: string[], select: boolean) => void;
  copyFormTemplate: boolean;
  onSelectAsActiveSource: (sourceId: string, versionId: string, totalCriteria: number) => void;
  onCopyAllWithTemplate?: (sourceId: string, versionId: string) => void;
  onCopySelectedCriteria?: (criterionIds: string[]) => void;
  isCopying: boolean;
}

export function ScoringCriteriaReuseAccordionItem({
  source,
  isExpanded,
  onToggleExpand,
  targetVersionId,
  selectedCriterionIds,
  onToggleSelectCriterion,
  onSelectMultipleCriteria,
  copyFormTemplate,
  onSelectAsActiveSource,
  onCopyAllWithTemplate,
  onCopySelectedCriteria,
  isCopying,
}: ScoringCriteriaReuseAccordionItemProps) {
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [activeTab, setActiveTab] = useState<'criteria' | 'template'>('criteria');
  const [criteriaPage, setCriteriaPage] = useState(1);

  const versionsQuery = useQuery(
    reusableSourceVersionsQueryOptions(source.id, targetVersionId, isExpanded),
  );
  const versions = versionsQuery.data?.items ?? [];

  useEffect(() => {
    if (versions.length > 0) {
      if (!selectedVersionId || !versions.some((v) => v.id === selectedVersionId)) {
        setSelectedVersionId(versions[0].id);
      }
    } else if (!versionsQuery.isPending) {
      setSelectedVersionId('');
    }
  }, [versions, selectedVersionId, versionsQuery.isPending]);

  const criteriaQuery = useQuery(
    reusableCriteriaQueryOptions(
      selectedVersionId,
      { page: criteriaPage, limit: 10 },
      Boolean(isExpanded && selectedVersionId),
    ),
  );
  const criteria = criteriaQuery.data?.items ?? [];
  const criteriaPagination = criteriaQuery.data?.pagination;

  // Cập nhật nguồn đang xem cho form template sao chép nếu có
  useEffect(() => {
    if (isExpanded && selectedVersionId) {
      onSelectAsActiveSource(source.id, selectedVersionId, criteriaPagination?.total ?? 0);
    }
  }, [isExpanded, selectedVersionId, source.id, criteriaPagination?.total, onSelectAsActiveSource]);

  const selectedCountInSource = selectedCriterionIds.filter((id) =>
    criteria.some((c) => c.id === id),
  ).length;

  return (
    <article
      className={`overflow-hidden rounded-2xl border transition-all duration-200 ${
        isExpanded
          ? 'border-accent/40 ring-accent/20 bg-white shadow-md ring-1'
          : 'border-line bg-surface-1 hover:border-accent/30 shadow-2xs hover:bg-white'
      }`}
    >
      {/* 1. Header của Accordion Item */}
      <header
        onClick={onToggleExpand}
        className="flex cursor-pointer flex-wrap items-center justify-between gap-4 p-4.5 select-none sm:p-5"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${
              isExpanded ? 'bg-accent text-white shadow-xs' : 'bg-surface-2 text-fg-subtle'
            }`}
          >
            {source.kind === 'SYSTEM' ? (
              <BookOpenCheck className="size-5" />
            ) : (
              <Layers className="size-5" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-fg truncate text-base font-bold">{source.name}</h3>
              {source.entryCohortCode ? (
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  Khóa {source.entryCohortCode}
                </span>
              ) : null}
              {source.templateKind ? (
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                    TEMPLATE_KIND_LABELS[source.templateKind]?.className ?? 'bg-sky-50 text-sky-700'
                  }`}
                >
                  {TEMPLATE_KIND_LABELS[source.templateKind]?.label ?? source.templateKind}
                </span>
              ) : null}
            </div>

            <div className="text-fg-subtle mt-1 flex flex-wrap items-center gap-3 text-xs">
              <span>
                {source.criterionCount ? `${source.criterionCount} tiêu chí` : 'Chưa có tiêu chí'}
              </span>
              <span>·</span>
              <span>
                {source.kind === 'SYSTEM' ? 'Mẫu chuẩn hệ thống' : 'Bộ tiêu chí tùy chỉnh'}
              </span>
              {selectedCountInSource > 0 ? (
                <>
                  <span>·</span>
                  <span className="text-accent font-semibold">
                    Đã chọn {selectedCountInSource} tiêu chí
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isExpanded && versions.length > 1 && (
            <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 text-xs">
              <span className="text-fg-subtle font-medium">Phiên bản:</span>
              <select
                value={selectedVersionId}
                onChange={(e) => {
                  setSelectedVersionId(e.target.value);
                  setCriteriaPage(1);
                }}
                className="border-line-strong text-fg focus:border-accent h-8 rounded-lg border bg-white px-2.5 text-xs font-semibold outline-none"
              >
                {versions.map((version) => (
                  <option key={version.id} value={version.id}>
                    Phiên bản {version.versionNumber} (
                    {version.status === 'PUBLISHED' ? 'Đã công bố' : 'Bản nháp'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            aria-label={isExpanded ? 'Thu gọn' : 'Sổ xuống xem chi tiết'}
            className="text-fg-subtle hover:text-fg hover:bg-surface-2 grid size-8 place-items-center rounded-lg transition-colors"
          >
            {isExpanded ? <ChevronUp className="size-5" /> : <ChevronDown className="size-5" />}
          </button>
        </div>
      </header>

      {/* 2. Nội dung mở rộng khi sổ xuống */}
      {isExpanded && (
        <div className="border-line space-y-4 border-t bg-slate-50/50 p-4 sm:p-6">
          {/* Tabs chuyển đổi giữa Tiêu chí và Mẫu đơn */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="border-line bg-surface-2 flex items-center rounded-xl border p-1">
              <button
                type="button"
                onClick={() => setActiveTab('criteria')}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                  activeTab === 'criteria'
                    ? 'text-accent bg-white shadow-xs'
                    : 'text-fg-subtle hover:text-fg'
                }`}
              >
                <FileSpreadsheet className="size-4" />
                <span>Danh sách tiêu chí</span>
                {criteriaPagination?.total ? (
                  <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 text-[11px] font-bold">
                    {criteriaPagination.total}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('template')}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                  activeTab === 'template'
                    ? 'text-accent bg-white shadow-xs'
                    : 'text-fg-subtle hover:text-fg'
                }`}
              >
                <FileText className="size-4" />
                <span>Xem thử mẫu đơn</span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  Chuẩn A4
                </span>
              </button>
            </div>

            {activeTab === 'template' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isCopying || !selectedVersionId}
                onClick={() => onCopyAllWithTemplate?.(source.id, selectedVersionId)}
                className="border-line text-accent hover:bg-accent-soft h-8 text-xs font-semibold whitespace-normal"
              >
                {isCopying ? (
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                  <Copy aria-hidden="true" className="size-4" />
                )}
                Sao chép mẫu đơn & toàn bộ tiêu chí
              </Button>
            )}
          </div>

          {/* Tab 1: Danh sách tiêu chí */}
          {activeTab === 'criteria' && (
            <div>
              {criteriaQuery.isPending && !criteria.length ? (
                <DetailSkeleton label="Đang tải danh sách tiêu chí..." />
              ) : criteriaQuery.error ? (
                <p
                  role="alert"
                  className="text-danger bg-danger-soft rounded-xl p-4 text-xs font-medium"
                >
                  {scoringErrorMessage(criteriaQuery.error)}
                </p>
              ) : criteria.length > 0 ? (
                <div className="space-y-3">
                  <ReusableCriteriaTable
                    criteria={criteria}
                    selectedCriterionIds={selectedCriterionIds}
                    copyFormTemplate={copyFormTemplate}
                    selectionDisabled={copyFormTemplate || isCopying}
                    isCopying={isCopying}
                    onToggleSelectCriterion={onToggleSelectCriterion}
                    onSelectMultipleCriteria={onSelectMultipleCriteria}
                    onCopySelectedCriteria={onCopySelectedCriteria}
                    onCopyAllWithTemplate={
                      selectedVersionId
                        ? () => onCopyAllWithTemplate?.(source.id, selectedVersionId)
                        : undefined
                    }
                  />

                  {/* Phân trang danh sách tiêu chí */}
                  {criteriaPagination && criteriaPagination.totalPages > 1 ? (
                    <div className="border-line text-fg-subtle flex items-center justify-between border-t pt-3 text-xs">
                      <span>
                        Trang {criteriaPagination.page} / {criteriaPagination.totalPages} (
                        {criteriaPagination.total} tiêu chí)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!criteriaPagination.hasPreviousPage || criteriaQuery.isFetching}
                          onClick={() => setCriteriaPage((p) => Math.max(1, p - 1))}
                          className="h-7.5 px-3 text-xs"
                        >
                          Trang trước
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!criteriaPagination.hasNextPage || criteriaQuery.isFetching}
                          onClick={() => setCriteriaPage((p) => p + 1)}
                          className="h-7.5 px-3 text-xs"
                        >
                          Trang sau
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="border-line text-fg-subtle rounded-xl border border-dashed bg-white p-8 text-center text-xs">
                  Bộ tiêu chí này chưa có tiêu chí để sao chép.
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Xem thử mẫu đơn */}
          {activeTab === 'template' && (
            <ReuseFormTemplatePreview sourceRuleSetId={source.id} sourceName={source.name} />
          )}
        </div>
      )}
    </article>
  );
}
