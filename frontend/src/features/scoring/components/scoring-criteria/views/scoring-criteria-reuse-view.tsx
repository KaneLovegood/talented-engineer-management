'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpenCheck, Copy, Layers, LoaderCircle, Search } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { copyCriteria, scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  reusableSourcesQueryOptions,
  ruleSetQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { ReusableSourceKind, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { useDebounce } from '@/hooks/use-debounce';

import { ScoringCriteriaReuseAccordionItem } from '../reuse/scoring-criteria-reuse-accordion-item';
import { Page } from './scoring-criteria-subviews';

interface ScoringCriteriaReuseViewProps {
  targetRuleSet?: ScoringRuleSet | null;
  targetRuleSetId?: string;
  targetVersionId: string;
  onExit: () => void;
  onCopied: (copiedCount: number) => Promise<void> | void;
}

export function ScoringCriteriaReuseView({
  targetRuleSet,
  targetRuleSetId,
  targetVersionId,
  onExit,
  onCopied,
}: ScoringCriteriaReuseViewProps) {
  const queryClient = useQueryClient();

  const ruleSetQuery = useQuery({
    ...ruleSetQueryOptions(targetRuleSetId ?? ''),
    enabled: Boolean(targetRuleSetId && !targetRuleSet),
  });
  const resolvedTargetRuleSet = targetRuleSet ?? ruleSetQuery.data ?? null;
  const currentTargetRuleSetId = targetRuleSet?.id ?? targetRuleSetId ?? resolvedTargetRuleSet?.id;

  const [sourceKind, setSourceKind] = useState<ReusableSourceKind>('SYSTEM');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [sourcePage, setSourcePage] = useState(1);
  const [expandedSourceId, setExpandedSourceId] = useState<string>('');
  const [activeSourceInfo, setActiveSourceInfo] = useState<{
    sourceId: string;
    versionId: string;
    totalCriteria: number;
  } | null>(null);

  const [selectedCriterionIds, setSelectedCriterionIds] = useState<string[]>([]);
  const [copyFormTemplate, setCopyFormTemplate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSourcePage(1);
  }, [debouncedSearch]);

  const sourcesQuery = useQuery(
    reusableSourcesQueryOptions({
      kind: sourceKind,
      search: debouncedSearch,
      page: sourcePage,
      limit: 10,
      excludeRuleSetId: currentTargetRuleSetId,
    }),
  );
  const sources = (sourcesQuery.data?.items ?? []).filter(
    (source) => (source.criterionCount ?? 0) > 0 && source.id !== currentTargetRuleSetId,
  );
  const sourcesPagination = sourcesQuery.data?.pagination;

  // Mặc định thu gọn mọi bộ tiêu chí khi mới vào trang, chỉ dọn dẹp ID đang mở nếu không còn trong danh sách
  useEffect(() => {
    if (expandedSourceId && sources.length > 0 && !sources.some((s) => s.id === expandedSourceId)) {
      setExpandedSourceId('');
      setActiveSourceInfo(null);
    } else if (!sourcesQuery.isPending && sources.length === 0) {
      setExpandedSourceId('');
      setActiveSourceInfo(null);
    }
  }, [sources, expandedSourceId, sourcesQuery.isPending]);

  const copyMutation = useMutation({
    mutationFn: (criterionIds: string[]) =>
      copyCriteria(
        targetVersionId,
        criterionIds,
        copyFormTemplate
          ? { copyFormTemplate: true, sourceVersionId: activeSourceInfo?.versionId }
          : {},
      ),
  });

  function handleSourceKindChange(kind: ReusableSourceKind) {
    setSourceKind(kind);
    setSearch('');
    setSourcePage(1);
    setExpandedSourceId('');
    setActiveSourceInfo(null);
    setSelectedCriterionIds([]);
  }

  function handleToggleSelectCriterion(criterionId: string) {
    setSelectedCriterionIds((current) =>
      current.includes(criterionId)
        ? current.filter((id) => id !== criterionId)
        : [...current, criterionId],
    );
  }

  function handleSelectMultipleCriteria(criterionIds: string[], select: boolean) {
    setSelectedCriterionIds((current) => {
      const set = new Set(current);
      if (select) {
        criterionIds.forEach((id) => set.add(id));
      } else {
        criterionIds.forEach((id) => set.delete(id));
      }
      return Array.from(set);
    });
  }

  const handleSelectAsActiveSource = useCallback(
    (sourceId: string, versionId: string, totalCriteria: number) => {
      setActiveSourceInfo({ sourceId, versionId, totalCriteria });
    },
    [],
  );

  async function handleCopySelectedCriteria(criterionIds: string[]) {
    if (!criterionIds.length) {
      return;
    }
    setError(null);
    try {
      const copied = await copyCriteria(targetVersionId, criterionIds, {});
      await queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === 'scoring',
      });
      await onCopied(copied.length);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    }
  }

  async function handleCopyAllWithTemplate(sourceId: string, versionId: string) {
    setError(null);
    setActiveSourceInfo({ sourceId, versionId, totalCriteria: 0 });
    setCopyFormTemplate(true);
    try {
      const copied = await copyCriteria(targetVersionId, [], {
        copyFormTemplate: true,
        sourceVersionId: versionId,
      });
      await queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === 'scoring' && query.queryKey[3] === 'form-template',
      });
      await onCopied(copied.length);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    }
  }

  return (
    <Page>
      <PageHeader
        backButton={<BackButton onClick={onExit} title="Quay lại danh sách tiêu chí" />}
        icon={Copy}
        title="Dùng Lại Tiêu Chí & Mẫu Đơn"
        subtitle={
          resolvedTargetRuleSet
            ? `Áp dụng vào bộ tiêu chí: ${resolvedTargetRuleSet.name} · Bản sao tiêu chí hoạt động độc lập và chỉnh sửa tự do`
            : 'Chọn các tiêu chí và mẫu đơn có sẵn từ hệ thống hoặc các bộ tiêu chí khác'
        }
      />

      {error ? (
        <div
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger mb-4 rounded-xl border p-4 text-xs font-semibold"
        >
          {error}
        </div>
      ) : null}

      {/* 1. Bộ lọc trên cùng: Loại nguồn và Ô tìm kiếm */}
      <div className="border-line bg-surface-1 mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 shadow-2xs">
        <div className="border-line bg-surface-2 flex items-center rounded-xl border p-1">
          <button
            type="button"
            onClick={() => handleSourceKindChange('SYSTEM')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              sourceKind === 'SYSTEM'
                ? 'text-accent bg-white shadow-xs'
                : 'text-fg-subtle hover:text-fg'
            }`}
          >
            <BookOpenCheck className="size-4" />
            <span>Mẫu hệ thống</span>
          </button>
          <button
            type="button"
            onClick={() => handleSourceKindChange('RULE_SET')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
              sourceKind === 'RULE_SET'
                ? 'text-accent bg-white shadow-xs'
                : 'text-fg-subtle hover:text-fg'
            }`}
          >
            <Layers className="size-4" />
            <span>Bộ tiêu chí của bạn</span>
          </button>
        </div>

        <div className="relative min-w-[280px] flex-1 sm:max-w-md">
          <Search
            aria-hidden="true"
            className="text-fg-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm bộ tiêu chí khả dụng theo tên..."
            className="border-line-strong text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-10 w-full rounded-xl border bg-white pr-8 pl-10 text-xs transition-colors outline-none focus:ring-1"
          />
          {sourcesQuery.isFetching && (
            <LoaderCircle className="text-accent pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin" />
          )}
        </div>
      </div>

      {/* 2. Danh sách Accordion các bộ tiêu chí */}
      <div className="space-y-4 pb-28">
        {sourcesQuery.isPending && !sources.length ? (
          <DetailSkeleton label="Đang tải danh sách bộ tiêu chí khả dụng..." />
        ) : sources.length === 0 ? (
          <div className="border-line-strong text-fg-subtle flex flex-col items-center justify-center rounded-2xl border border-dashed bg-white p-12 text-center text-xs">
            Không tìm thấy bộ tiêu chí khả dụng nào phù hợp.
          </div>
        ) : (
          sources.map((source) => (
            <ScoringCriteriaReuseAccordionItem
              key={source.id}
              source={source}
              isExpanded={expandedSourceId === source.id}
              onToggleExpand={() =>
                setExpandedSourceId((prev) => (prev === source.id ? '' : source.id))
              }
              targetVersionId={targetVersionId}
              selectedCriterionIds={selectedCriterionIds}
              onToggleSelectCriterion={handleToggleSelectCriterion}
              onSelectMultipleCriteria={handleSelectMultipleCriteria}
              copyFormTemplate={copyFormTemplate}
              onSelectAsActiveSource={handleSelectAsActiveSource}
              onCopyAllWithTemplate={handleCopyAllWithTemplate}
              onCopySelectedCriteria={handleCopySelectedCriteria}
              isCopying={copyMutation.isPending}
            />
          ))
        )}

        {/* Phân trang danh sách bộ tiêu chí */}
        {sourcesPagination && sourcesPagination.totalPages > 1 ? (
          <div className="border-line text-fg-subtle flex items-center justify-between border-t pt-4 text-xs">
            <span>
              Trang {sourcesPagination.page} / {sourcesPagination.totalPages} (
              {sourcesPagination.total} bộ tiêu chí)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!sourcesPagination.hasPreviousPage || sourcesQuery.isFetching}
                onClick={() => setSourcePage((p) => Math.max(1, p - 1))}
                className="h-8 px-3 text-xs"
              >
                Trang trước
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!sourcesPagination.hasNextPage || sourcesQuery.isFetching}
                onClick={() => setSourcePage((p) => p + 1)}
                className="h-8 px-3 text-xs"
              >
                Trang sau
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Đã xoá thanh footer cố định theo góp ý thiết kế */}
    </Page>
  );
}
