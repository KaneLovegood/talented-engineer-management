'use client';

import {
  BookOpen,
  ChevronRight,
  Copy,
  Edit2,
  Eye,
  Grid3X3,
  Layers,
  RotateCcw,
  Search,
  ShieldCheck,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import type { CriterionTemplateResponse } from '@/features/scoring/types/scoring.types';

import {
  getCategoryInfo,
  getScopeBadge,
  getScoringMethodLabel,
  getScoringMethodShortLabel,
} from '../lib/definitions-metadata';

export function DefinitionsTemplatesGrid({
  isSplit,
  isLoading,
  error,
  filteredTemplates,
  activePanelTemplateId,
  hasActiveFilters,
  isSystemAdmin,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
  onResetFilters,
}: {
  isSplit: boolean;
  isLoading: boolean;
  error: unknown;
  filteredTemplates: CriterionTemplateResponse[];
  activePanelTemplateId?: string;
  hasActiveFilters: boolean;
  isSystemAdmin: boolean;
  onSelect: (t: CriterionTemplateResponse) => void;
  onEdit: (t: CriterionTemplateResponse) => void;
  onDuplicate: (t: CriterionTemplateResponse) => void;
  onDelete: (t: CriterionTemplateResponse) => void;
  onResetFilters: () => void;
}) {
  if (isLoading) {
    if (isSplit) {
      return (
        <div className="space-y-2.5">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-8 rounded-lg" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <Skeleton className="h-4 w-16 rounded-full" />
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-9 rounded-xl" />
                  <div className="space-y-1">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <div className="mt-4 space-y-1.5">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-6 w-16 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-xs text-rose-700">
        Không thể tải danh sách mẫu tiêu chí: {scoringErrorMessage(error)}
      </div>
    );
  }
  if (filteredTemplates.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500 shadow-xs">
        <BookOpen className="mx-auto mb-3 size-12 text-slate-300" />
        <h3 className="text-base font-bold text-slate-800">Không tìm thấy mẫu tiêu chí nào</h3>
        <p className="mt-1 text-xs text-slate-500">
          {hasActiveFilters
            ? 'Thử thay đổi từ khóa tìm kiếm hoặc bỏ chọn các bộ lọc phía trên.'
            : 'Nhấn "Thêm tiêu chí mẫu" để khởi tạo tiêu chí dùng chung đầu tiên.'}
        </p>
        {hasActiveFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetFilters}
            className="mt-4 text-xs font-semibold"
          >
            <RotateCcw className="mr-1.5 size-3.5" /> Bỏ lọc
          </Button>
        )}
      </div>
    );
  }

  if (isSplit) {
    return (
      <div className="space-y-2.5">
        {filteredTemplates.map((template) => {
          const scope = getScopeBadge(template.publicationScope);
          const category = getCategoryInfo(template.category);
          const CategoryIcon = category.icon;
          const groups = template.scoring?.groups ?? [];
          const scoringMethods = Array.from(new Set(groups.map((g) => g.method)));
          const inputFields = template.inputSchema ?? [];
          const isSelected = activePanelTemplateId === template.id;

          return (
            <article
              key={template.id}
              onClick={() => onSelect(template)}
              className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition-all duration-150 ${
                isSelected
                  ? 'border-accent bg-accent-soft/50 ring-accent/20 border-l-accent border-l-4 shadow-xs ring-2'
                  : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className={`grid size-8 shrink-0 place-items-center rounded-lg border ${category.badgeClass}`}
                    >
                      <CategoryIcon className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <h4
                        className={`truncate text-xs font-bold transition-colors ${
                          isSelected ? 'text-accent' : 'group-hover:text-accent text-slate-900'
                        }`}
                        title={template.name}
                      >
                        {template.name}
                      </h4>
                      <span className="block text-[10px] text-slate-400">{category.label}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {template.isSystem && (
                      <span className="py-0.2 inline-flex items-center gap-0.5 rounded-full border border-sky-200 bg-sky-50 px-1.5 text-[9px] font-bold text-sky-700">
                        <ShieldCheck className="size-2.5" /> Hệ thống
                      </span>
                    )}
                    <span
                      className={`py-0.2 rounded-full border px-1.5 text-[9px] font-bold ${scope.className}`}
                    >
                      {scope.label}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-accent font-bold">🎯 {template.maxScore}đ</span>
                    <span>•</span>
                    <span>⚖️ x{template.weight ?? 1}</span>
                    <span>•</span>
                    <span>📋 {inputFields.length} trường</span>
                  </div>

                  <div className="flex items-center gap-1">
                    {scoringMethods.map((m) => (
                      <span
                        key={m}
                        className="text-accent rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold"
                      >
                        {getScoringMethodShortLabel(m)}
                      </span>
                    ))}
                    {isSelected ? (
                      <ChevronRight className="text-accent size-3.5" />
                    ) : (
                      <ChevronRight className="size-3.5 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {filteredTemplates.map((template) => {
        const canEdit = !template.isSystem || isSystemAdmin;
        const scope = getScopeBadge(template.publicationScope);
        const category = getCategoryInfo(template.category);
        const CategoryIcon = category.icon;
        const groups = template.scoring?.groups ?? [];
        const scoringMethods = Array.from(new Set(groups.map((g) => g.method)));
        const inputFields = template.inputSchema ?? [];

        return (
          <article
            key={template.id}
            onClick={() => onSelect(template)}
            className="group hover:border-accent/40 relative flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`grid size-10 shrink-0 place-items-center rounded-xl border ${category.badgeClass}`}
                  >
                    <CategoryIcon className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className="group-hover:text-accent truncate text-sm font-bold text-slate-900 transition-colors"
                      title={template.name}
                    >
                      {template.name}
                    </h3>
                    <span className="block text-[11px] font-medium text-slate-500">
                      {category.label}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  {template.isSystem ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                      <ShieldCheck className="size-3" /> Hệ thống
                    </span>
                  ) : (
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Tùy chỉnh
                    </span>
                  )}
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${scope.className}`}
                  >
                    {scope.label}
                  </span>
                </div>
              </div>

              {template.description && (
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {template.description}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2 border-y border-slate-100 py-2.5 text-center">
                <div>
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">
                    Điểm tối đa
                  </span>
                  <span className="text-accent font-mono text-xs font-bold">
                    {template.maxScore}đ
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">
                    Trọng số
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-700">
                    x{template.weight ?? 1}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-slate-400 uppercase">
                    Trường dữ liệu
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-700">
                    {inputFields.length}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                <div className="flex items-center gap-1">
                  {scoringMethods.map((m) => (
                    <span
                      key={m}
                      className="text-accent inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold"
                    >
                      {m === 'TIERS' && <Layers className="size-2.5" />}
                      {m === 'MATRIX' && <Grid3X3 className="size-2.5" />}
                      {m === 'LINEAR' && <Sliders className="size-2.5" />}
                      {getScoringMethodLabel(m)}
                    </span>
                  ))}
                </div>
                <span className="font-mono text-[10px] text-slate-400">#{template.code}</span>
              </div>
            </div>

            <div
              className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSelect(template)}
                className="hover:border-accent hover:bg-accent-soft hover:text-accent h-8 gap-1.5 border-slate-200 text-xs font-semibold text-slate-700"
              >
                <Eye className="size-3.5" /> Xem chi tiết quy tắc
              </Button>

              <div className="flex items-center gap-1">
                {canEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit(template)}
                    className="h-8 gap-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    title="Chỉnh sửa mẫu tiêu chí"
                  >
                    <Edit2 className="size-3.5" /> Sửa
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onDuplicate(template)}
                  className="h-8 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  title="Nhân bản mẫu này"
                >
                  <Copy className="size-3.5" />
                </Button>
                {canEdit && !template.isSystem && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(template)}
                    className="h-8 text-xs text-rose-600 hover:bg-rose-50"
                    title="Xóa mẫu tiêu chí"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function DefinitionsFilterBar({
  isSplit,
  search,
  setSearch,
  categoryFilter,
  setCategoryFilter,
  scopeFilter,
  setScopeFilter,
  hasActiveFilters,
  onResetFilters,
}: {
  isSplit: boolean;
  search: string;
  setSearch: (v: string) => void;
  categoryFilter: string;
  setCategoryFilter: (v: string) => void;
  scopeFilter: string;
  setScopeFilter: (v: string) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className={`flex flex-col gap-3 ${isSplit ? '' : 'md:flex-row md:items-center'}`}>
        <div className={`relative min-w-[200px] ${isSplit ? 'w-full' : 'flex-[2]'}`}>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm theo tên, mã hoặc mô tả..."
            className="focus:border-accent focus:ring-accent/20 h-10 w-full rounded-xl border border-slate-200 pr-9 pl-10 text-xs text-slate-800 transition outline-none focus:ring-2"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-2.5 grid size-5 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className={`flex items-center gap-2 ${isSplit ? 'flex-col sm:flex-row' : 'flex-1'}`}>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="focus:border-accent h-10 w-full flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300"
          >
            <option value="ALL">Tất cả danh mục</option>
            <option value="ACADEMIC">Học tập & Điểm số</option>
            <option value="PERSONAL_ACHIEVEMENT">Thành tích & Khen thưởng</option>
            <option value="OTHER">Hoạt động khác</option>
          </select>

          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="focus:border-accent h-10 w-full flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300"
          >
            <option value="ALL">Tất cả phạm vi</option>
            <option value="SCHOOL_WIDE">Toàn trường</option>
            <option value="DEPARTMENT">Cấp Khoa</option>
            <option value="SECTOR">Cấp Ngành</option>
          </select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-10 shrink-0 gap-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              title="Đặt lại bộ lọc"
            >
              <RotateCcw className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function DefinitionsTemplatesList({
  isSplit,
  grid,
  filterBar,
}: {
  isSplit: boolean;
  grid: React.ReactNode;
  filterBar: React.ReactNode;
}) {
  void isSplit;
  return (
    <div className="space-y-4">
      {filterBar}
      {grid}
    </div>
  );
}
