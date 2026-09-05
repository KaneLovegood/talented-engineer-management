'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpen, Check, Layers, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import { criterionDefinitionsQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type { CriterionDefinition, PublicationScope } from '@/features/scoring/types/scoring.types';

const inputClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

function getScopeLabel(scope: PublicationScope): string {
  switch (scope) {
    case 'SCHOOL_WIDE':
      return 'Toàn trường';
    case 'DEPARTMENT':
      return 'Cấp Khoa';
    case 'SECTOR':
      return 'Cấp Ngành';
  }
}

function getScopeBadgeColor(scope: PublicationScope): string {
  switch (scope) {
    case 'SCHOOL_WIDE':
      return 'bg-[#d9e2ff] text-[#001944]';
    case 'DEPARTMENT':
      return 'bg-[#e8edf5] text-[#395ca5]';
    case 'SECTOR':
      return 'bg-[#fff3e0] text-[#735a00]';
  }
}

export function CustomDefinitionLibraryModal({
  onClose,
  onCreateNew,
  onSelect,
}: {
  onClose: () => void;
  onCreateNew: () => void;
  onSelect: (definition: CriterionDefinition) => void;
}) {
  const { data: definitions = [], isLoading } = useQuery(criterionDefinitionsQueryOptions());
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return definitions.filter((def) => {
      const matchSearch =
        !q ||
        def.name.toLowerCase().includes(q) ||
        def.description?.toLowerCase().includes(q) ||
        def.code.toLowerCase().includes(q);
      const matchScope = scopeFilter === 'ALL' || def.publicationScope === scopeFilter;
      return matchSearch && matchScope;
    });
  }, [definitions, search, scopeFilter]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#001b3d]/45 p-4"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Thư viện tiêu chí tự định nghĩa"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#c4c6d2] bg-white shadow-[0_20px_60px_rgba(0,27,61,0.22)]"
      >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-[#e0e3e6] px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-[#191c1e]">Thư viện tiêu chí được chia sẻ</h2>
            <p className="mt-0.5 text-xs text-[#62656f]">
              Chọn một tiêu chí đã định nghĩa trong ngành, khoa hoặc toàn trường để tái sử dụng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-lg hover:bg-[#eceef1]"
          >
            <X className="size-5 text-[#434651]" />
          </button>
        </header>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[#f0f2f5] bg-[#f7f9fc] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute top-3 left-3 size-4 text-[#747782]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tiêu chí theo tên, mô tả..."
                className={`${inputClass} pl-9`}
              />
            </div>
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="h-10 rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs font-medium text-[#434651] outline-none"
            >
              <option value="ALL">Tất cả phạm vi</option>
              <option value="SECTOR">Cấp Ngành</option>
              <option value="DEPARTMENT">Cấp Khoa</option>
              <option value="SCHOOL_WIDE">Toàn trường</option>
            </select>
          </div>
          <Button
            type="button"
            onClick={onCreateNew}
            className="h-10 shrink-0 bg-[#002b6b] px-4 text-xs font-semibold text-white hover:bg-[#1a428a]"
          >
            <Plus className="mr-1.5 size-4" /> Định nghĩa tiêu chí riêng
          </Button>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <TableSkeleton rows={4} label="Đang tải thư viện tiêu chí" />
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BookOpen className="size-10 text-[#c4c6d2]" />
              <p className="mt-3 text-sm font-semibold text-[#191c1e]">
                {definitions.length === 0
                  ? 'Chưa có tiêu chí nào trong thư viện chia sẻ.'
                  : 'Không tìm thấy tiêu chí phù hợp với từ khóa.'}
              </p>
              <p className="mt-1 text-xs text-[#747782]">
                Bạn có thể tạo mới tiêu chí riêng bằng nút bên trên.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filtered.map((def) => {
                const fieldsCount = def.attributesSchema?.length ?? 0;

                return (
                  <div
                    key={def.id}
                    className="flex flex-col justify-between rounded-xl border border-[#e0e3e6] bg-white p-4 transition hover:border-[#002b6b] hover:shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-[#191c1e]">{def.name}</h4>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold shrink-0 ${getScopeBadgeColor(
                            def.publicationScope,
                          )}`}
                        >
                          {getScopeLabel(def.publicationScope)}
                        </span>
                      </div>
                      {def.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-[#62656f]">
                          {def.description}
                        </p>
                      ) : null}

                      {/* Fields preview chips */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#747782]">
                          <Layers className="size-3" /> {fieldsCount} ô thông tin:
                        </span>
                        {(def.attributesSchema ?? []).slice(0, 3).map((f) => (
                          <span
                            key={f.key}
                            className="rounded bg-[#f2f4f7] px-1.5 py-0.5 text-[10px] text-[#434651]"
                          >
                            {f.label}
                          </span>
                        ))}
                        {fieldsCount > 3 ? (
                          <span className="text-[10px] text-[#747782]">
                            +{fieldsCount - 3} nữa
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#f0f2f5] pt-3">
                      <span className="text-[10px] text-[#747782]">
                        Phiên bản schema: v{def.currentSchemaVersion}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onSelect(def)}
                        className="h-8 bg-[#002b6b] px-3 text-xs text-white hover:bg-[#1a428a]"
                      >
                        <Check className="mr-1 size-3.5" /> Sử dụng
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

