'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { BookOpenCheck, Copy, FileText, Layers, LoaderCircle, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { copyCriteria, scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import {
  reusableCriteriaQueryOptions,
  reusableSourcesQueryOptions,
  reusableSourceVersionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { ReusableSourceKind } from '@/features/scoring/types/scoring.types';
import { useDebounce } from '@/hooks/use-debounce';

import { ReusableCriterionCard } from './reusable-criterion-card';

const selectFieldClass =
  'h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm text-fg transition-colors outline-none focus:border-accent focus:ring-1 focus:ring-accent/20 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-fg-subtle';

export function CopyCriteriaDialog({
  targetVersionId,
  onClose,
  onCopied,
}: {
  targetVersionId: string;
  onClose: () => void;
  onCopied: (copiedCount: number) => Promise<void>;
}) {
  const [sourceKind, setSourceKind] = useState<ReusableSourceKind>('SYSTEM');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [sourcePage, setSourcePage] = useState(1);
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [criteriaPage, setCriteriaPage] = useState(1);
  const [selectedCriterionIds, setSelectedCriterionIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSourcePage(1);
  }, [debouncedSearch]);

  const sourcesQuery = useQuery(
    reusableSourcesQueryOptions({
      kind: sourceKind,
      search: debouncedSearch,
      page: sourcePage,
      limit: 20,
    }),
  );
  const sources = sourcesQuery.data?.items ?? [];
  const sourcesPagination = sourcesQuery.data?.pagination;

  const versionsQuery = useQuery(
    reusableSourceVersionsQueryOptions(
      selectedSourceId,
      targetVersionId,
      Boolean(selectedSourceId),
    ),
  );
  const versions = versionsQuery.data?.items ?? [];

  useEffect(() => {
    if (sources.length > 0) {
      if (!selectedSourceId || !sources.some((s) => s.id === selectedSourceId)) {
        setSelectedSourceId(sources[0].id);
      }
    } else if (!sourcesQuery.isPending) {
      setSelectedSourceId('');
    }
  }, [sources, selectedSourceId, sourcesQuery.isPending]);

  useEffect(() => {
    if (!selectedSourceId) {
      setSelectedVersionId('');
      return;
    }
    if (versions.length > 0) {
      setSelectedVersionId((current) =>
        versions.some((item) => item.id === current) ? current : (versions[0]?.id ?? ''),
      );
    } else if (!versionsQuery.isPending) {
      setSelectedVersionId('');
    }
  }, [selectedSourceId, versions, versionsQuery.isPending]);

  const criteriaQuery = useQuery(
    reusableCriteriaQueryOptions(
      selectedVersionId,
      { page: criteriaPage, limit: 10 },
      Boolean(selectedVersionId),
    ),
  );
  const criteria = criteriaQuery.data?.items ?? [];
  const criteriaPagination = criteriaQuery.data?.pagination;

  const copyMutation = useMutation({
    mutationFn: (criterionIds: string[]) => copyCriteria(targetVersionId, criterionIds),
  });
  const isCopying = copyMutation.isPending;

  async function submit() {
    setError(null);
    try {
      const copied = await copyMutation.mutateAsync(selectedCriterionIds);
      await onCopied(copied.length);
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    }
  }

  const allCurrentPageSelected =
    criteria.length > 0 &&
    criteria.every((criterion) => selectedCriterionIds.includes(criterion.id));

  function toggleSelectAllCurrentPage() {
    if (allCurrentPageSelected) {
      const currentPageIds = new Set(criteria.map((c) => c.id));
      setSelectedCriterionIds((current) => current.filter((id) => !currentPageIds.has(id)));
    } else {
      const next = new Set(selectedCriterionIds);
      criteria.forEach((c) => next.add(c.id));
      setSelectedCriterionIds(Array.from(next));
    }
  }

  return (
    <div
      className="hover:bg-accent-strong/45 fixed inset-0 z-50 grid place-items-center p-3 backdrop-blur-[2px] sm:p-5"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-criteria-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="border-line-strong/80 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_20px_60px_rgba(0,27,61,0.25)]"
      >
        {/* Header */}
        <header className="border-line flex items-start justify-between gap-4 border-b px-6 py-5">
          <div className="flex items-start gap-3.5">
            <span className="bg-accent-soft text-accent grid size-10 shrink-0 place-items-center rounded-xl">
              <Copy aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h2 id="copy-criteria-title" className="text-fg text-lg font-bold">
                Dùng lại tiêu chí cũ
              </h2>
              <p className="text-fg-subtle mt-0.5 text-xs">
                Chọn các tiêu chí cần sao chép. Bản sao được tạo độc lập và có thể chỉnh sửa tự do
                trong phiên bản nháp hiện tại; mọi thay đổi trên bản sao hoặc bản nguồn không ảnh
                hưởng lẫn nhau.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng thư viện tiêu chí"
            onClick={onClose}
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-accent/35 grid size-8 shrink-0 place-items-center rounded-lg transition-colors focus-visible:ring-1"
          >
            <X aria-hidden="true" className="size-4.5" />
          </button>
        </header>

        {/* Body Content */}
        <div className="space-y-5 overflow-y-auto p-6">
          {/* Source Selection Card */}
          <div className="border-line bg-bg space-y-4 rounded-xl border p-4.5">
            {/* Kind switcher and search */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="border-line bg-surface-2 grid h-10 grid-cols-2 items-center rounded-lg border p-1">
                <button
                  type="button"
                  onClick={() => {
                    setSourceKind('SYSTEM');
                    setSearch('');
                    setSourcePage(1);
                    setSelectedSourceId('');
                    setSelectedVersionId('');
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  className={`flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
                    sourceKind === 'SYSTEM'
                      ? 'text-accent bg-white shadow-xs'
                      : 'text-fg-subtle hover:text-fg'
                  }`}
                >
                  <BookOpenCheck className="size-3.5" />
                  Mẫu hệ thống
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceKind('RULE_SET');
                    setSearch('');
                    setSourcePage(1);
                    setSelectedSourceId('');
                    setSelectedVersionId('');
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  className={`flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${
                    sourceKind === 'RULE_SET'
                      ? 'text-accent bg-white shadow-xs'
                      : 'text-fg-subtle hover:text-fg'
                  }`}
                >
                  <Layers className="size-3.5" />
                  Bộ tiêu chí của bạn
                </button>
              </div>

              <div className="relative w-full">
                <Search
                  aria-hidden="true"
                  className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm kiếm theo tên..."
                  className="border-line-strong text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-10 w-full rounded-lg border bg-white pr-8 pl-9 text-sm transition-colors outline-none focus:ring-1"
                />
                {sourcesQuery.isFetching && (
                  <LoaderCircle className="text-accent pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin" />
                )}
              </div>
            </div>

            {/* Source and Version Selectors */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-wider uppercase">
                  Bộ tiêu chí nguồn
                </label>
                <select
                  value={selectedSourceId}
                  onChange={(event) => {
                    setSelectedSourceId(event.target.value);
                    setSelectedVersionId('');
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  disabled={sourcesQuery.isPending}
                  className={selectFieldClass}
                >
                  {sources.length === 0 ? (
                    <option value="">
                      {sourcesQuery.isPending
                        ? '-- Đang tải danh sách... --'
                        : '-- Không tìm thấy bộ tiêu chí nguồn phù hợp --'}
                    </option>
                  ) : (
                    sources.map((source) => (
                      <option key={source.id} value={source.id}>
                        {source.name} {source.entryCohortCode ? `· ${source.entryCohortCode}` : ''}
                        {source.criterionCount ? ` (${source.criterionCount} tiêu chí)` : ''}
                      </option>
                    ))
                  )}
                </select>

                {sourcesPagination && sourcesPagination.totalPages > 1 ? (
                  <div className="text-fg-subtle mt-2 flex items-center justify-between text-[11px]">
                    <span>
                      Trang {sourcesPagination.page} / {sourcesPagination.totalPages} (
                      {sourcesPagination.total} nguồn)
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!sourcesPagination.hasPreviousPage || sourcesQuery.isFetching}
                        onClick={() => setSourcePage((p) => Math.max(1, p - 1))}
                        className="h-6.5 px-2 text-[11px]"
                      >
                        Trang trước
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!sourcesPagination.hasNextPage || sourcesQuery.isFetching}
                        onClick={() => setSourcePage((p) => p + 1)}
                        className="h-6.5 px-2 text-[11px]"
                      >
                        Trang sau
                      </Button>
                    </div>
                  </div>
                ) : null}

                {sourcesQuery.error ? (
                  <p role="alert" className="text-danger mt-1 text-xs">
                    {scoringErrorMessage(sourcesQuery.error)}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="text-fg-muted mb-1.5 block text-[11px] font-semibold tracking-wider uppercase">
                  Phiên bản nguồn
                </label>
                <select
                  value={selectedVersionId}
                  disabled={!selectedSourceId || versionsQuery.isPending || sourceKind === 'SYSTEM'}
                  onChange={(event) => {
                    setSelectedVersionId(event.target.value);
                    setSelectedCriterionIds([]);
                    setCriteriaPage(1);
                  }}
                  className={selectFieldClass}
                >
                  {!selectedSourceId ? (
                    <option value="">Vui lòng chọn bộ tiêu chí nguồn trước</option>
                  ) : sourceKind === 'SYSTEM' ? (
                    <option value={selectedVersionId}>
                      Phiên bản {versions[0]?.versionNumber ?? 1} · Mẫu hệ thống
                    </option>
                  ) : versions.length ? (
                    versions.map((version) => (
                      <option key={version.id} value={version.id}>
                        Phiên bản {version.versionNumber} ·{' '}
                        {version.status === 'DRAFT'
                          ? 'Bản nháp'
                          : version.isActive === false
                            ? 'Dừng hoạt động'
                            : 'Hoạt động'}
                      </option>
                    ))
                  ) : (
                    <option value="">Không có phiên bản hợp lệ</option>
                  )}
                </select>

                {versionsQuery.error ? (
                  <p role="alert" className="text-danger mt-1 text-xs">
                    {scoringErrorMessage(versionsQuery.error)}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {error ? (
            <p role="alert" className="bg-danger-soft text-danger rounded-lg p-3 text-sm">
              {error}
            </p>
          ) : null}

          {/* Criteria List Section */}
          <div>
            <div className="flex items-center justify-between gap-3 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-fg font-semibold">Danh sách tiêu chí</h3>
                <span className="bg-accent-soft text-accent rounded-full px-2.5 py-0.5 text-xs font-bold">
                  {selectedCriterionIds.length} đã chọn
                </span>
                {criteriaPagination?.total ? (
                  <span className="text-fg-subtle text-xs">
                    / {criteriaPagination.total} tiêu chí
                  </span>
                ) : null}
              </div>

              {selectedVersionId && criteria.length ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={toggleSelectAllCurrentPage}
                  className="text-accent hover:bg-accent-soft h-8 text-xs font-semibold"
                >
                  {allCurrentPageSelected ? 'Bỏ chọn tất cả trang này' : 'Chọn tất cả trang này'}
                </Button>
              ) : null}
            </div>

            {!selectedSourceId ? (
              <div className="border-line-strong bg-bg flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center">
                <div className="bg-surface-2 text-fg-subtle grid size-12 place-items-center rounded-full">
                  <FileText className="size-6" />
                </div>
                <p className="text-fg mt-3 text-sm font-semibold">
                  {sourcesQuery.isPending && 'Đang tải danh sách bộ tiêu chí nguồn...'}
                  {!sourcesQuery.isPending &&
                    (sources.length === 0
                      ? 'Không tìm thấy bộ tiêu chí nguồn nào'
                      : 'Chưa chọn bộ tiêu chí nguồn')}
                </p>
                <p className="text-fg-subtle mt-1 text-xs">
                  {sources.length === 0
                    ? 'Thử thay đổi từ khóa tìm kiếm hoặc chuyển đổi giữa Mẫu hệ thống và Bộ tiêu chí của bạn.'
                    : 'Vui lòng chọn một mẫu hệ thống hoặc bộ tiêu chí có sẵn ở phía trên để xem các tiêu chí có thể sao chép.'}
                </p>
              </div>
            ) : criteriaQuery.isPending && !criteriaQuery.data ? (
              <DetailSkeleton className="bg-bg" label="Đang tải tiêu chí nguồn" />
            ) : criteriaQuery.error ? (
              <p role="alert" className="bg-danger-soft text-danger rounded-lg p-3 text-sm">
                {scoringErrorMessage(criteriaQuery.error)}
              </p>
            ) : criteria.length ? (
              <div className="space-y-3">
                <div className="grid gap-3">
                  {criteria.map((criterion) => {
                    const checked = selectedCriterionIds.includes(criterion.id);
                    return (
                      <ReusableCriterionCard
                        key={criterion.id}
                        criterion={criterion}
                        checked={checked}
                        onToggleSelect={() =>
                          setSelectedCriterionIds((current) =>
                            checked
                              ? current.filter((id) => id !== criterion.id)
                              : [...current, criterion.id],
                          )
                        }
                      />
                    );
                  })}
                </div>

                {criteriaPagination && criteriaPagination.totalPages > 1 ? (
                  <div className="border-line text-fg-subtle flex items-center justify-between border-t pt-3 text-xs">
                    <span>
                      Trang {criteriaPagination.page} / {criteriaPagination.totalPages} (
                      {criteriaPagination.total} tiêu chí)
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!criteriaPagination.hasPreviousPage || criteriaQuery.isFetching}
                        onClick={() => setCriteriaPage((p) => Math.max(1, p - 1))}
                        className="h-8 px-3 text-xs"
                      >
                        Trang trước
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!criteriaPagination.hasNextPage || criteriaQuery.isFetching}
                        onClick={() => setCriteriaPage((p) => p + 1)}
                        className="h-8 px-3 text-xs"
                      >
                        Trang sau
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="border-line-strong bg-bg flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center">
                <p className="text-fg text-sm font-semibold">Không có tiêu chí</p>
                <p className="text-fg-subtle mt-1 text-xs">
                  Bộ hoặc phiên bản này chưa có tiêu chí để sao chép.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="border-line bg-bg flex flex-col-reverse gap-2.5 border-t px-6 py-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isCopying}
            onClick={onClose}
            className="border-line-strong h-10 px-5 text-sm"
          >
            Hủy
          </Button>
          <Button
            type="button"
            disabled={isCopying || selectedCriterionIds.length === 0}
            onClick={() => void submit()}
            className="bg-accent hover:bg-accent-strong h-10 px-5 text-sm font-medium text-white shadow-xs disabled:opacity-50"
          >
            {isCopying ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Copy aria-hidden="true" className="size-4" />
            )}
            Sao chép{' '}
            {selectedCriterionIds.length ? `${selectedCriterionIds.length} tiêu chí` : 'tiêu chí'}
          </Button>
        </footer>
      </section>
    </div>
  );
}
