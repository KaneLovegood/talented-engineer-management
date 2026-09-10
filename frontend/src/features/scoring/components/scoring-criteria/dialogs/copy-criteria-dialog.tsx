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
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] transition-colors outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20 disabled:cursor-not-allowed disabled:bg-[#f2f4f7] disabled:text-[#747782]';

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
      className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-3 backdrop-blur-[2px] sm:p-5"
      onMouseDown={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="copy-criteria-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#c4c6d2]/80 bg-white shadow-[0_20px_60px_rgba(0,27,61,0.25)]"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-[#e0e3e6] px-6 py-5">
          <div className="flex items-start gap-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#d9e2ff] text-[#002b6b]">
              <Copy aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h2 id="copy-criteria-title" className="text-lg font-bold text-[#191c1e]">
                Dùng lại tiêu chí cũ
              </h2>
              <p className="mt-0.5 text-xs text-[#747782]">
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
            className="grid size-8 shrink-0 place-items-center rounded-lg text-[#747782] transition-colors hover:bg-[#eceef1] hover:text-[#191c1e] focus-visible:ring-3 focus-visible:ring-[#395ca5]/35"
          >
            <X aria-hidden="true" className="size-4.5" />
          </button>
        </header>

        {/* Body Content */}
        <div className="space-y-5 overflow-y-auto p-6">
          {/* Source Selection Card */}
          <div className="space-y-4 rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4.5">
            {/* Kind switcher and search */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="grid h-10 grid-cols-2 items-center rounded-lg border border-[#d5d8df] bg-[#eceef1] p-1">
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
                      ? 'bg-white text-[#002b6b] shadow-xs'
                      : 'text-[#5d5f68] hover:text-[#191c1e]'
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
                      ? 'bg-white text-[#002b6b] shadow-xs'
                      : 'text-[#5d5f68] hover:text-[#191c1e]'
                  }`}
                >
                  <Layers className="size-3.5" />
                  Bộ tiêu chí của bạn
                </button>
              </div>

              <div className="relative w-full">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#747782]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm kiếm theo tên..."
                  className="h-10 w-full rounded-lg border border-[#c4c6d2] bg-white pr-8 pl-9 text-sm text-[#191c1e] transition-colors outline-none placeholder:text-[#747782] focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20"
                />
                {sourcesQuery.isFetching && (
                  <LoaderCircle className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-[#395ca5]" />
                )}
              </div>
            </div>

            {/* Source and Version Selectors */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#434651] uppercase">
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
                        {source.name} {source.programId ? `· ${source.programId}` : ''}
                        {source.criterionCount ? ` (${source.criterionCount} tiêu chí)` : ''}
                      </option>
                    ))
                  )}
                </select>

                {sourcesPagination && sourcesPagination.totalPages > 1 ? (
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#747782]">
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
                  <p role="alert" className="mt-1 text-xs text-[#ba1a1a]">
                    {scoringErrorMessage(sourcesQuery.error)}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#434651] uppercase">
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
                  <p role="alert" className="mt-1 text-xs text-[#ba1a1a]">
                    {scoringErrorMessage(versionsQuery.error)}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {error ? (
            <p role="alert" className="rounded-lg bg-[#ffdad6] p-3 text-sm text-[#93000a]">
              {error}
            </p>
          ) : null}

          {/* Criteria List Section */}
          <div>
            <div className="flex items-center justify-between gap-3 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[#191c1e]">Danh sách tiêu chí</h3>
                <span className="rounded-full bg-[#e8eefc] px-2.5 py-0.5 text-xs font-bold text-[#002b6b]">
                  {selectedCriterionIds.length} đã chọn
                </span>
                {criteriaPagination?.total ? (
                  <span className="text-xs text-[#747782]">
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
                  className="h-8 text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]"
                >
                  {allCurrentPageSelected ? 'Bỏ chọn tất cả trang này' : 'Chọn tất cả trang này'}
                </Button>
              ) : null}
            </div>

            {!selectedSourceId ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-[#fbfcfd] px-6 py-12 text-center">
                <div className="grid size-12 place-items-center rounded-full bg-[#f2f4f7] text-[#747782]">
                  <FileText className="size-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#191c1e]">
                  {sourcesQuery.isPending
                    ? 'Đang tải danh sách bộ tiêu chí nguồn...'
                    : sources.length === 0
                      ? 'Không tìm thấy bộ tiêu chí nguồn nào'
                      : 'Chưa chọn bộ tiêu chí nguồn'}
                </p>
                <p className="mt-1 text-xs text-[#747782]">
                  {sources.length === 0
                    ? 'Thử thay đổi từ khóa tìm kiếm hoặc chuyển đổi giữa Mẫu hệ thống và Bộ tiêu chí của bạn.'
                    : 'Vui lòng chọn một mẫu hệ thống hoặc bộ tiêu chí có sẵn ở phía trên để xem các tiêu chí có thể sao chép.'}
                </p>
              </div>
            ) : criteriaQuery.isPending && !criteriaQuery.data ? (
              <DetailSkeleton className="bg-[#f7f9fc]" label="Đang tải tiêu chí nguồn" />
            ) : criteriaQuery.error ? (
              <p role="alert" className="rounded-lg bg-[#ffdad6] p-3 text-sm text-[#93000a]">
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
                  <div className="flex items-center justify-between border-t border-[#e0e3e6] pt-3 text-xs text-[#747782]">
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
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#c4c6d2] bg-[#fbfcfd] px-6 py-8 text-center">
                <p className="text-sm font-semibold text-[#191c1e]">Không có tiêu chí</p>
                <p className="mt-1 text-xs text-[#747782]">
                  Bộ hoặc phiên bản này chưa có tiêu chí để sao chép.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="flex flex-col-reverse gap-2.5 border-t border-[#e0e3e6] bg-[#f7f9fc] px-6 py-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isCopying}
            onClick={onClose}
            className="h-10 border-[#c4c6d2] px-5 text-sm"
          >
            Hủy
          </Button>
          <Button
            type="button"
            disabled={isCopying || selectedCriterionIds.length === 0}
            onClick={() => void submit()}
            className="h-10 bg-[#002b6b] px-5 text-sm font-medium text-white shadow-xs hover:bg-[#1a428a] disabled:opacity-50"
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
