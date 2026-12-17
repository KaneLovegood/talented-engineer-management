'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import {
  copyCriteria,
  listReusableCriteria,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import {
  reusableSourcesQueryOptions,
  reusableSourceVersionsQueryOptions,
  ruleSetQueryOptions,
  versionFormTemplateQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  ReusableSourceKind,
  ReusableSourceSummary,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';
import { useDebounce } from '@/hooks/use-debounce';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

import { ReuseSourceDrawer } from '../reuse/reuse-source-drawer';
import { ReuseSourceList } from '../reuse/reuse-source-list';
import {
  REUSE_TEMPLATE_KIND_LABELS,
  type ReuseSourceSortField,
  ReuseSourceToolbar,
} from '../reuse/reuse-source-toolbar';

interface ScoringCriteriaReuseViewProps {
  embedded?: boolean;
  targetRuleSet?: ScoringRuleSet | null;
  targetRuleSetId?: string;
  targetVersionId: string;
  onExit: () => void;
  onCopied: (formTemplateCopied: boolean) => Promise<void> | void;
}

export function ScoringCriteriaReuseView({
  embedded = false,
  targetRuleSet,
  targetRuleSetId,
  targetVersionId,
  onExit,
  onCopied,
}: ScoringCriteriaReuseViewProps) {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = usePersistentViewMode();

  const ruleSetQuery = useQuery({
    ...ruleSetQueryOptions(targetRuleSetId ?? ''),
    enabled: Boolean(targetRuleSetId && !targetRuleSet),
  });
  const resolvedTargetRuleSet = targetRuleSet ?? ruleSetQuery.data ?? null;
  const currentTargetRuleSetId = targetRuleSet?.id ?? targetRuleSetId ?? resolvedTargetRuleSet?.id;

  const [sourceKind, setSourceKind] = useState<ReusableSourceKind>('SYSTEM');
  const [kindFilter, setKindFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [sourcePage, setSourcePage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<ReuseSourceSortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [inspectingSource, setInspectingSource] = useState<ReusableSourceSummary | null>(null);
  const [copyingSourceId, setCopyingSourceId] = useState<string | null>(null);
  const [isDrawerCopying, setIsDrawerCopying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSourcePage(1);
  }, [debouncedSearch]);

  const sourcesQuery = useQuery(
    reusableSourcesQueryOptions({
      excludeRuleSetId: currentTargetRuleSetId,
      kind: sourceKind,
      limit: pageSize,
      page: sourcePage,
      search: debouncedSearch,
    }),
  );

  const systemCountQuery = useQuery(
    reusableSourcesQueryOptions({
      excludeRuleSetId: currentTargetRuleSetId,
      kind: 'SYSTEM',
      limit: 1,
      page: 1,
      search: '',
    }),
  );
  const ruleSetCountQuery = useQuery(
    reusableSourcesQueryOptions({
      excludeRuleSetId: currentTargetRuleSetId,
      kind: 'RULE_SET',
      limit: 1,
      page: 1,
      search: '',
    }),
  );

  const systemTotal = systemCountQuery.data?.pagination.total;
  const ruleSetTotal = ruleSetCountQuery.data?.pagination.total;

  const visibleSources = useMemo(() => {
    const filtered = (sourcesQuery.data?.items ?? []).filter(
      (source) =>
        (source.criterionCount ?? 0) > 0 &&
        source.id !== currentTargetRuleSetId &&
        (!kindFilter || source.templateKind === kindFilter),
    );
    const dir = sortDirection === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'cohort':
          return (a.entryCohortCode ?? '').localeCompare(b.entryCohortCode ?? '', 'vi') * dir;
        case 'count':
          return ((a.criterionCount ?? 0) - (b.criterionCount ?? 0)) * dir;
        case 'kind': {
          const aKind = a.templateKind
            ? (REUSE_TEMPLATE_KIND_LABELS[a.templateKind] ?? a.templateKind)
            : '';
          const bKind = b.templateKind
            ? (REUSE_TEMPLATE_KIND_LABELS[b.templateKind] ?? b.templateKind)
            : '';
          return aKind.localeCompare(bKind, 'vi') * dir;
        }
        case 'name':
        default:
          return a.name.localeCompare(b.name, 'vi') * dir;
      }
    });
  }, [currentTargetRuleSetId, kindFilter, sortDirection, sortField, sourcesQuery.data?.items]);

  const handleSort = (field: ReuseSourceSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleSourceKindChange = (kind: ReusableSourceKind) => {
    setSourceKind(kind);
    setKindFilter('');
    setSearch('');
    setSourcePage(1);
    setInspectingSource(null);
    setError(null);
  };

  const handleResetFilters = () => {
    setSearch('');
    setKindFilter('');
    setSourcePage(1);
  };

  async function finishCopy(copiedCount: number, formTemplateCopied: boolean) {
    await queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === 'scoring',
    });
    setInspectingSource(null);
    await onCopied(formTemplateCopied);
    const criteriaMessage = `Đã sao chép ${copiedCount} tiêu chí`;
    notification.success(
      formTemplateCopied && copiedCount === 0
        ? 'Đã cập nhật mẫu đơn từ phiên bản nguồn.'
        : `${criteriaMessage}${formTemplateCopied ? ' kèm mẫu đơn.' : '.'}`,
    );
  }

  async function handleCopySelected(criterionIds: string[]) {
    if (!criterionIds.length) {
      return;
    }
    setError(null);
    setIsDrawerCopying(true);
    try {
      const copied = await copyCriteria(targetVersionId, criterionIds, {});
      await finishCopy(copied.length, false);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    } finally {
      setIsDrawerCopying(false);
    }
  }

  async function handleCopyAllWithTemplate(sourceVersionId: string) {
    setError(null);
    setIsDrawerCopying(true);
    try {
      const copied = await copyCriteria(targetVersionId, [], {
        copyFormTemplate: true,
        sourceVersionId,
      });
      await finishCopy(copied.length, true);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    } finally {
      setIsDrawerCopying(false);
    }
  }

  async function handleQuickCopyAll(source: ReusableSourceSummary) {
    setError(null);
    setCopyingSourceId(source.id);
    try {
      const versionsRes = await queryClient.fetchQuery({
        ...reusableSourceVersionsQueryOptions(source.id, targetVersionId, true),
        staleTime: 0,
      });
      const sourceVersionId = versionsRes.items[0]?.id;
      if (!sourceVersionId) {
        setError('Bộ tiêu chí này chưa có phiên bản khả dụng để sao chép.');
        return;
      }
      const { applicationFormTemplate } = await queryClient.fetchQuery({
        ...versionFormTemplateQueryOptions(sourceVersionId),
        staleTime: 0,
      });
      const copyFormTemplate = Boolean(applicationFormTemplate?.blocks?.length);
      let copied;
      if (copyFormTemplate) {
        copied = await copyCriteria(targetVersionId, [], {
          copyFormTemplate: true,
          sourceVersionId,
        });
      } else {
        const criteriaRes = await listReusableCriteria(sourceVersionId, { limit: 100, page: 1 });
        const ids = criteriaRes.items.map((item) => item.id);
        if (!ids.length) {
          setError('Bộ tiêu chí này chưa có tiêu chí khả dụng để sao chép.');
          return;
        }
        copied = await copyCriteria(targetVersionId, ids, {});
      }
      await finishCopy(copied.length, copyFormTemplate);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    } finally {
      setCopyingSourceId(null);
    }
  }

  const otherKind: ReusableSourceKind = sourceKind === 'SYSTEM' ? 'RULE_SET' : 'SYSTEM';
  const otherKindTotal = otherKind === 'RULE_SET' ? (ruleSetTotal ?? 0) : (systemTotal ?? 0);
  const otherKindLabel = otherKind === 'RULE_SET' ? 'Bộ tiêu chí khác' : 'Thư viện mẫu';
  const isBusy = Boolean(copyingSourceId) || isDrawerCopying;
  const isFilterActive = Boolean(search.trim() || kindFilter);

  const pagination = sourcesQuery.data?.pagination;
  const showPagination =
    !(sourcesQuery.isPending && !visibleSources.length) &&
    visibleSources.length > 0 &&
    Boolean(pagination && pagination.total > 0);
  const paginationFooter =
    showPagination && pagination ? (
      <PinnedPaginationFooter
        fixedBelowLg
        page={sourcePage}
        totalPages={pagination.totalPages}
        totalItems={pagination.total}
        hasPreviousPage={pagination.hasPreviousPage}
        hasNextPage={pagination.hasNextPage}
        onPageChange={setSourcePage}
        pageSize={pageSize}
        pageSizeOptions={pagination.total > 5 ? [5, 10, 15] : [5]}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setSourcePage(1);
        }}
        itemLabel="bộ tiêu chí"
      />
    ) : undefined;

  const content = (
    <div
      className={cn(
        'mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 pt-4 sm:px-6 lg:overflow-hidden lg:px-8',
        showPagination ? 'pb-20 lg:pb-0' : 'pb-6 lg:pb-6',
      )}
    >
      {/* Silent Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center gap-2.5 border-b border-slate-200/70 pb-3 dark:border-neutral-800">
        <BackButton onClick={onExit} title="Quay lại danh sách tiêu chí" />
        <h1 className="text-fg font-[family-name:var(--font-hanken)] text-base font-bold tracking-tight sm:text-lg">
          Dùng lại tiêu chí
        </h1>
        {resolvedTargetRuleSet ? (
          <span
            title={`Đích: ${resolvedTargetRuleSet.name}`}
            className="bg-surface-2 text-fg-muted inline-flex max-w-[260px] items-center gap-1 truncate rounded-full px-2.5 py-0.5 text-xs font-medium sm:max-w-[380px]"
          >
            <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{resolvedTargetRuleSet.name}</span>
          </span>
        ) : null}
      </header>

      <ReuseSourceToolbar
        isFetching={sourcesQuery.isFetching}
        isFilterActive={isFilterActive}
        kindFilter={kindFilter}
        onKindFilterChange={(val) => {
          setKindFilter(val);
          setSourcePage(1);
        }}
        onResetFilters={handleResetFilters}
        onSearchChange={setSearch}
        onSourceKindChange={handleSourceKindChange}
        onViewModeChange={setViewMode}
        ruleSetTotal={ruleSetTotal}
        search={search}
        sourceKind={sourceKind}
        systemTotal={systemTotal}
        viewMode={viewMode}
      />

      {error && !inspectingSource ? (
        <DismissibleNotice
          role="alert"
          className="border-danger/30 bg-danger-soft text-danger flex shrink-0 items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </DismissibleNotice>
      ) : null}

      {sourcesQuery.isPending && !visibleSources.length ? (
        <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full">
            <tbody>
              <TableRowsSkeleton columns={5} rows={5} />
            </tbody>
          </table>
        </div>
      ) : (
        <ReuseSourceList
          copyingSourceId={copyingSourceId}
          isBusy={isBusy}
          isFilterActive={isFilterActive}
          isSearching={sourcesQuery.isFetching && visibleSources.length > 0}
          onExit={onExit}
          onInspect={(source) => {
            setError(null);
            setInspectingSource(source);
          }}
          onQuickCopyAll={(source) => void handleQuickCopyAll(source)}
          onResetFilters={handleResetFilters}
          onSort={handleSort}
          onSwitchOtherKind={() => handleSourceKindChange(otherKind)}
          otherKindLabel={otherKindLabel}
          otherKindTotal={otherKindTotal}
          sortDirection={sortDirection}
          sortField={sortField}
          sourceKind={sourceKind}
          sources={visibleSources}
          viewMode={viewMode}
        />
      )}

      {inspectingSource ? (
        <ReuseSourceDrawer
          key={inspectingSource.id}
          error={error}
          source={inspectingSource}
          targetName={resolvedTargetRuleSet?.name}
          targetVersionId={targetVersionId}
          isCopying={isDrawerCopying}
          onClose={() => {
            setError(null);
            setInspectingSource(null);
          }}
          onCopySelected={handleCopySelected}
          onCopyAllWithTemplate={handleCopyAllWithTemplate}
        />
      ) : null}
    </div>
  );

  if (embedded) {
    return (
      <div className="flex min-h-0 flex-1 flex-col lg:overflow-hidden">
        {content}
        {paginationFooter}
      </div>
    );
  }

  return (
    <DriveSheetMain
      footer={paginationFooter}
      scrollClassName="flex flex-col !pt-0 !pb-0 lg:overflow-hidden"
    >
      {content}
    </DriveSheetMain>
  );
}
