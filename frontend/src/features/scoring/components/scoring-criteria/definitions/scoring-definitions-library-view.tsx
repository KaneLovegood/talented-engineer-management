'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Edit2,
  Eye,
  FileText,
  GraduationCap,
  Grid3X3,
  Layers,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { TableSkeleton } from '@/components/ui/skeleton';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  createCriterionTemplate,
  deleteCriterionTemplate,
  scoringErrorMessage,
  updateCriterionTemplate,
} from '@/features/scoring/api/scoring.api';
import { CriterionScoringSummary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-summary';
import {
  CustomCriterionFieldsEditor,
  slugifyKey,
} from '@/features/scoring/components/scoring-criteria/criterion/custom-criterion-fields-editor';
import { NumberInput } from '@/features/scoring/components/shared/criterion-form-fields';
import {
  criterionTemplatesQueryOptions,
  scoringQueryKeys,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  CreateCriterionTemplateInput,
  CriterionTemplateResponse,
  PublicationScope,
  ScoringGroup,
  UpdateCriterionTemplateInput,
} from '@/features/scoring/types/scoring.types';
import { notification, notifyApiError } from '@/lib/notification';

const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const labelClass = 'mb-1.5 block text-xs font-bold text-slate-700 uppercase tracking-wider';

function getScopeBadge(scope: PublicationScope) {
  switch (scope) {
    case 'SCHOOL_WIDE':
      return {
        label: 'Toàn trường',
        className: 'bg-purple-50 text-purple-700 border-purple-200/80',
      };
    case 'DEPARTMENT':
      return {
        label: 'Cấp Khoa',
        className: 'bg-blue-50 text-blue-700 border-blue-200/80',
      };
    case 'SECTOR':
      return {
        label: 'Cấp Ngành',
        className: 'bg-amber-50 text-amber-800 border-amber-200/80',
      };
  }
}

function getCategoryInfo(category: 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER') {
  switch (category) {
    case 'ACADEMIC':
      return {
        label: 'Học tập & Điểm số',
        icon: GraduationCap,
        badgeClass: 'text-[#002b6b] bg-[#edf3ff] border-[#c6d7fe]',
        iconBg: 'bg-[#edf3ff] text-[#002b6b]',
      };
    case 'PERSONAL_ACHIEVEMENT':
      return {
        label: 'Thành tích & Khen thưởng',
        icon: Award,
        badgeClass: 'text-amber-700 bg-amber-50 border-amber-200',
        iconBg: 'bg-amber-50 text-amber-600',
      };
    case 'OTHER':
    default:
      return {
        label: 'Hoạt động khác',
        icon: Sparkles,
        badgeClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        iconBg: 'bg-emerald-50 text-emerald-600',
      };
  }
}

export function ScoringDefinitionsLibraryView() {
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canCreate } = useRbac();

  const { data: templates = [], isLoading, error } = useQuery(criterionTemplatesQueryOptions());

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Preview Rules Modal
  const [previewTemplate, setPreviewTemplate] = useState<CriterionTemplateResponse | null>(null);

  // Delete Confirmation State
  const [deletingTemplate, setDeletingTemplate] = useState<CriterionTemplateResponse | null>(null);

  // Create / Edit Template Modal State
  const [editingTemplate, setEditingTemplate] = useState<CriterionTemplateResponse | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // Form states for Create/Edit Template
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER'>(
    'ACADEMIC',
  );
  const [publicationScope, setPublicationScope] = useState<PublicationScope>('SECTOR');
  const [maxScore, setMaxScore] = useState(10);
  const [weight, setWeight] = useState(1);
  const [fallbackScore, setFallbackScore] = useState(0);
  const [isMandatory, setIsMandatory] = useState(false);
  const [fields, setFields] = useState<AchievementAttributeField[]>([]);
  const [scoringGroups, setScoringGroups] = useState<ScoringGroup[]>([]);

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCriterionTemplateInput }) =>
      updateCriterionTemplate(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criterionTemplates() });
      notification.success('Đã cập nhật mẫu tiêu chí thành công.');
      setEditingTemplate(null);
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể cập nhật mẫu tiêu chí.' });
    },
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateCriterionTemplateInput) => createCriterionTemplate(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criterionTemplates() });
      notification.success('Đã tạo mẫu tiêu chí mới thành công.');
      setIsCreatingNew(false);
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể tạo mẫu tiêu chí.' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCriterionTemplate(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criterionTemplates() });
      notification.success('Đã xóa mẫu tiêu chí.');
      setDeletingTemplate(null);
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể xóa mẫu tiêu chí.' });
    },
  });

  const handleOpenEdit = (tpl: CriterionTemplateResponse) => {
    setEditingTemplate(tpl);
    setIsCreatingNew(false);
    setPreviewTemplate(null);
    setName(tpl.name);
    setDescription(tpl.description || '');
    setCategory(tpl.category);
    setPublicationScope(tpl.publicationScope);
    setMaxScore(tpl.maxScore);
    setWeight(tpl.weight ?? 1);
    setFallbackScore(tpl.fallbackScore ?? 0);
    setIsMandatory(Boolean(tpl.isMandatory));
    setFields(tpl.inputSchema ? JSON.parse(JSON.stringify(tpl.inputSchema)) : []);
    setScoringGroups(tpl.scoring?.groups ? JSON.parse(JSON.stringify(tpl.scoring.groups)) : []);
  };

  const handleOpenCreate = () => {
    setEditingTemplate(null);
    setIsCreatingNew(true);
    setPreviewTemplate(null);
    setName('');
    setDescription('');
    setCategory('ACADEMIC');
    setPublicationScope('SECTOR');
    setMaxScore(10);
    setWeight(1);
    setFallbackScore(0);
    setIsMandatory(false);
    setFields([]);
    setScoringGroups([]);
  };

  const handleSaveModal = () => {
    if (!name.trim()) {
      notification.error('Vui lòng nhập tên mẫu tiêu chí.');
      return;
    }
    if (fields.length === 0) {
      notification.error('Vui lòng thêm ít nhất một trường thông tin.');
      return;
    }

    if (editingTemplate) {
      updateMutation.mutate({
        id: editingTemplate.id,
        input: {
          name: name.trim(),
          description: description.trim(),
          category,
          publicationScope,
          maxScore,
          weight,
          fallbackScore,
          isMandatory,
          inputSchema: fields,
          scoring: { groups: scoringGroups },
        },
      });
    } else {
      createMutation.mutate({
        code: slugifyKey(name.trim()),
        name: name.trim(),
        description: description.trim(),
        category,
        publicationScope,
        maxScore,
        weight,
        fallbackScore,
        isMandatory,
        inputSchema: fields,
        scoring: { groups: scoringGroups },
      });
    }
  };

  const handleScoringGroupChange = (updatedGroup: ScoringGroup) => {
    setScoringGroups((prev) => {
      const idx = prev.findIndex((g) => g.id === updatedGroup.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updatedGroup;
        return next;
      }
      return [...prev, updatedGroup];
    });
  };

  const handleScoringGroupRemove = (groupId: string) => {
    setScoringGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  // Summary statistics
  const stats = useMemo(() => {
    const total = templates.length;
    const system = templates.filter((t) => t.isSystem).length;
    const schoolWide = templates.filter((t) => t.publicationScope === 'SCHOOL_WIDE').length;
    const deptSector = templates.filter((t) => t.publicationScope !== 'SCHOOL_WIDE').length;
    return { total, system, schoolWide, deptSector };
  }, [templates]);

  // Filter logic
  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const matchScope = scopeFilter === 'ALL' || t.publicationScope === scopeFilter;
      const matchCategory = categoryFilter === 'ALL' || t.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q);
      return matchScope && matchCategory && matchSearch;
    });
  }, [templates, scopeFilter, categoryFilter, search]);

  const hasActiveFilters =
    search.trim() !== '' || scopeFilter !== 'ALL' || categoryFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setScopeFilter('ALL');
    setCategoryFilter('ALL');
  };

  const isModalOpen = Boolean(editingTemplate) || isCreatingNew;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span>Tiêu chí đánh giá</span>
            <span>•</span>
            <span className="text-[#002b6b]">Thư viện dùng chung</span>
          </div>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-[#002b6b] sm:text-3xl">
            Thư viện tiêu chí mẫu
          </h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Quản lý các tiêu chí mẫu chuẩn hóa, cấu hình trường dữ liệu và ma trận chấm điểm dùng
            chung cho các đợt xét tuyển.
          </p>
        </div>

        {canCreate('CRITERIA') && (
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-10 gap-2 rounded-xl bg-[#002b6b] px-4 font-semibold text-white shadow-xs hover:bg-[#1a428a]"
          >
            <Plus className="size-4" /> Thêm tiêu chí mẫu
          </Button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          {/* Search box */}
          <div className="relative min-w-[240px] flex-[2]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm tiêu chí mẫu theo tên, mã hoặc mô tả..."
              className="h-10 w-full rounded-xl border border-slate-200 pr-9 pl-10 text-xs text-slate-800 transition outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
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

          {/* Category dropdown (ở giữa) */}
          <div className="flex min-w-[200px] flex-1 items-center gap-2">
            <span className="shrink-0 text-xs font-semibold text-slate-600">Phân loại:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 w-full flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 focus:border-[#002b6b]"
            >
              <option value="ALL">Tất cả danh mục</option>
              <option value="ACADEMIC">Học tập & Điểm số</option>
              <option value="PERSONAL_ACHIEVEMENT">Thành tích & Khen thưởng</option>
              <option value="OTHER">Hoạt động khác</option>
            </select>
          </div>

          {/* Scope dropdown */}
          <div className="flex min-w-[180px] flex-1 items-center gap-2">
            <span className="shrink-0 text-xs font-semibold text-slate-600">Phạm vi:</span>
            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="h-10 w-full flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 focus:border-[#002b6b]"
            >
              <option value="ALL">Tất cả phạm vi</option>
              <option value="SCHOOL_WIDE">Toàn trường</option>
              <option value="DEPARTMENT">Cấp Khoa</option>
              <option value="SECTOR">Cấp Ngành</option>
            </select>
          </div>

          {/* Reset button */}
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-10 shrink-0 gap-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <RotateCcw className="size-3.5" /> Đặt lại
            </Button>
          )}
        </div>
      </div>

      {/* Main Grid Content */}
      {isLoading ? (
        <TableSkeleton rows={4} label="Đang tải danh sách mẫu..." />
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-xs text-rose-700">
          Không thể tải danh sách mẫu tiêu chí: {scoringErrorMessage(error)}
        </div>
      ) : filteredTemplates.length === 0 ? (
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
              onClick={resetFilters}
              className="mt-4 text-xs font-semibold"
            >
              <RotateCcw className="mr-1.5 size-3.5" /> Bỏ lọc
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#002b6b]/40 hover:shadow-md"
              >
                <div className="space-y-4">
                  {/* Card Top: Icon, Title, Badges */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        className={`grid size-10 shrink-0 place-items-center rounded-xl border ${category.badgeClass}`}
                      >
                        <CategoryIcon className="size-5" />
                      </div>
                      <div className="min-w-0">
                        <h3
                          className="truncate text-base font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]"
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

                  {/* Description */}
                  <p className="line-clamp-2 min-h-[32px] text-xs leading-relaxed text-slate-600">
                    {template.description || 'Không có mô tả chi tiết cho mẫu tiêu chí này.'}
                  </p>

                  {/* 3-Column Metrics Row */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-[#f7f9fc] p-2.5 text-center">
                    <div>
                      <span className="block text-[10px] font-semibold text-slate-400 uppercase">
                        Điểm tối đa
                      </span>
                      <span className="font-mono text-sm font-bold text-[#002b6b]">
                        {template.maxScore}đ
                      </span>
                    </div>
                    <div className="border-x border-slate-200/60">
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

                  {/* Fields & Methods Summary Box */}
                  <div className="space-y-2 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-xs">
                    {/* Input Schema Field Tags */}
                    <div>
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">
                        Trường nhập liệu ({inputFields.length}):
                      </span>
                      {inputFields.length === 0 ? (
                        <span className="text-[11px] text-slate-400 italic">
                          Chưa có trường dữ liệu
                        </span>
                      ) : (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {inputFields.slice(0, 3).map((f) => (
                            <span
                              key={f.key}
                              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {f.label}
                            </span>
                          ))}
                          {inputFields.length > 3 && (
                            <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              +{inputFields.length - 3} trường khác
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Scoring Methods Indicator */}
                    <div className="border-t border-slate-200/50 pt-2">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">
                        Phương thức tính điểm:
                      </span>
                      {groups.length === 0 ? (
                        <span className="text-[11px] text-slate-400 italic">
                          Chưa thiết lập quy tắc tự động
                        </span>
                      ) : (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {scoringMethods.map((m) => (
                            <span
                              key={m}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#002b6b]"
                            >
                              {m === 'TIERS' && <Layers className="size-3 text-[#002b6b]" />}
                              {m === 'MATRIX' && <Grid3X3 className="size-3 text-[#002b6b]" />}
                              {m === 'LINEAR' && <Sliders className="size-3 text-[#002b6b]" />}
                              {m === 'TIERS' && 'Phân bậc'}
                              {m === 'MATRIX' && 'Ma trận 2D'}
                              {m === 'LINEAR' && 'Tuyến tính'}
                            </span>
                          ))}
                          <span className="text-[11px] text-slate-500">
                            ({groups.length} nhóm quy tắc)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewTemplate(template)}
                    className="h-8 gap-1.5 border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-2xs hover:border-[#002b6b] hover:bg-[#edf3ff] hover:text-[#002b6b]"
                  >
                    <Eye className="size-3.5" /> Xem quy tắc chấm
                  </Button>

                  {canEdit && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEdit(template)}
                        className="h-8 gap-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        title="Chỉnh sửa mẫu tiêu chí"
                      >
                        <Edit2 className="size-3.5" /> Sửa
                      </Button>
                      {!template.isSystem && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingTemplate(template)}
                          className="h-8 border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          title="Xóa mẫu tiêu chí"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* PREVIEW TEMPLATE SCORING RULES MODAL */}
      {previewTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs sm:p-6"
        >
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setPreviewTemplate(null)} />

          <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 bg-[#f7f9fc] px-6 py-4">
              <div className="flex items-start gap-3">
                <div
                  className={`grid size-11 shrink-0 place-items-center rounded-xl border ${
                    getCategoryInfo(previewTemplate.category).badgeClass
                  }`}
                >
                  {React.createElement(getCategoryInfo(previewTemplate.category).icon, {
                    className: 'size-6',
                  })}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[#002b6b]">{previewTemplate.name}</h2>
                    {previewTemplate.isSystem && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                        <ShieldCheck className="size-3" /> Hệ thống
                      </span>
                    )}
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                        getScopeBadge(previewTemplate.publicationScope).className
                      }`}
                    >
                      {getScopeBadge(previewTemplate.publicationScope).label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Phân loại: {getCategoryInfo(previewTemplate.category).label} • Điểm tối đa:{' '}
                    <strong className="text-[#002b6b]">{previewTemplate.maxScore}đ</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
              {/* Description */}
              {previewTemplate.description && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 text-slate-700">
                  <span className="font-bold text-[#002b6b]">Mô tả tiêu chí:</span>{' '}
                  {previewTemplate.description}
                </div>
              )}

              {/* General Config Specs */}
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-4">
                <div>
                  <span className="block text-slate-500">Điểm tối đa:</span>
                  <span className="font-mono text-base font-bold text-[#002b6b]">
                    {previewTemplate.maxScore}đ
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Trọng số:</span>
                  <span className="font-mono text-base font-bold text-slate-800">
                    x{previewTemplate.weight ?? 1}
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Điểm mặc định:</span>
                  <span className="font-mono text-base font-bold text-slate-800">
                    {previewTemplate.fallbackScore ?? 0}đ
                  </span>
                </div>
                <div>
                  <span className="block text-slate-500">Yêu cầu bắt buộc:</span>
                  <span
                    className={`inline-block font-semibold ${
                      previewTemplate.isMandatory ? 'text-rose-600' : 'text-slate-700'
                    }`}
                  >
                    {previewTemplate.isMandatory ? 'Bắt buộc nộp' : 'Không bắt buộc'}
                  </span>
                </div>
              </div>

              {/* Input Schema Fields */}
              <div className="space-y-2.5">
                <h3 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
                  <FileText className="size-4 text-[#002b6b]" />
                  Các trường thông tin sinh viên cần nhập (
                  {previewTemplate.inputSchema?.length ?? 0})
                </h3>
                {!previewTemplate.inputSchema || previewTemplate.inputSchema.length === 0 ? (
                  <p className="text-slate-400 italic">
                    Mẫu tiêu chí này chưa có trường thông tin nào.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {previewTemplate.inputSchema.map((field) => (
                      <div
                        key={field.key}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-2xs"
                      >
                        <div>
                          <span className="font-bold text-slate-800">{field.label}</span>
                          <span className="block font-mono text-[10px] text-slate-400">
                            key: {field.key}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {field.type}
                          </span>
                          {field.required && (
                            <span className="ml-1 text-[10px] font-bold text-rose-500">*</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Full Scoring Rules Engine */}
              <div className="space-y-3 border-t border-slate-200 pt-5">
                <h3 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
                  <Sliders className="size-4 text-[#002b6b]" />
                  Bảng quy tắc tính điểm chi tiết
                </h3>

                <CriterionScoringSummary
                  inputSchema={previewTemplate.inputSchema}
                  scoring={previewTemplate.scoring}
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-[#f7f9fc] px-6 py-3.5">
              <span className="text-xs text-slate-500">
                Mã mẫu:{' '}
                <code className="font-mono font-bold text-slate-700">{previewTemplate.code}</code>
              </span>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewTemplate(null)}
                >
                  Đóng
                </Button>
                {canCreate('CRITERIA') && (!previewTemplate.isSystem || isSystemAdmin) && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleOpenEdit(previewTemplate)}
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    <Edit2 className="mr-1.5 size-3.5" /> Chỉnh sửa mẫu này
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTemplate && (
        <ConfirmationModal
          isOpen={Boolean(deletingTemplate)}
          onClose={() => setDeletingTemplate(null)}
          variant="danger"
          title="Xác nhận xóa mẫu tiêu chí"
          description={`Bạn có chắc chắn muốn xóa vĩnh viễn mẫu tiêu chí "${deletingTemplate.name}"? Hành động này không thể hoàn tác.`}
          confirmText="Xóa mẫu tiêu chí"
          isLoading={deleteMutation.isPending}
          onConfirm={async () => {
            await deleteMutation.mutateAsync(deletingTemplate.id);
          }}
        />
      )}

      {/* Create / Edit Template Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs sm:p-6"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => {
              setEditingTemplate(null);
              setIsCreatingNew(false);
            }}
          />

          <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#c4c6d2] bg-white shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#e2e8f0] px-6 py-4">
              <h2 className="text-base font-bold text-[#191c1e]">
                {editingTemplate
                  ? `Chỉnh sửa mẫu: ${editingTemplate.name}`
                  : 'Thêm mẫu tiêu chí mới'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingTemplate(null);
                  setIsCreatingNew(false);
                }}
                className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>TÊN MẪU TIÊU CHÍ *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ví dụ: Chứng chỉ Ngoại ngữ Chuẩn hóa"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>PHÂN LOẠI *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className={inputClass}
                  >
                    <option value="ACADEMIC">Học tập & Điểm số (ACADEMIC)</option>
                    <option value="PERSONAL_ACHIEVEMENT">
                      Thành tích & Khen thưởng (PERSONAL_ACHIEVEMENT)
                    </option>
                    <option value="OTHER">Hoạt động khác (OTHER)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClass}>MÔ TẢ MẪU</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mô tả mục đích và cách thức tính điểm của mẫu này..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div>
                  <label className={labelClass}>PHẠM VI CHIA SẺ</label>
                  <select
                    value={publicationScope}
                    onChange={(e) => setPublicationScope(e.target.value as PublicationScope)}
                    className={inputClass}
                  >
                    <option value="SECTOR">Cấp Ngành</option>
                    <option value="DEPARTMENT">Cấp Khoa</option>
                    <option value="SCHOOL_WIDE">Toàn trường</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>ĐIỂM TỐI ĐA *</label>
                  <NumberInput
                    className={inputClass}
                    value={maxScore}
                    onChange={(v) => setMaxScore(Number.isNaN(v) ? 0 : v)}
                  />
                </div>

                <div>
                  <label className={labelClass}>TRỌNG SỐ</label>
                  <NumberInput
                    className={inputClass}
                    value={weight}
                    onChange={(v) => setWeight(Number.isNaN(v) ? 1 : v)}
                  />
                </div>

                <div>
                  <label className={labelClass}>ĐIỂM MẶC ĐỊNH</label>
                  <NumberInput
                    className={inputClass}
                    value={fallbackScore}
                    onChange={(v) => setFallbackScore(Number.isNaN(v) ? 0 : v)}
                  />
                </div>
              </div>

              {/* Fields & Inline Scoring */}
              <div className="border-t border-[#e2e8f0] pt-4">
                <CustomCriterionFieldsEditor
                  fields={fields}
                  onChange={setFields}
                  scoringGroups={scoringGroups}
                  onScoringGroupChange={handleScoringGroupChange}
                  onScoringGroupRemove={handleScoringGroupRemove}
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-[#e2e8f0] bg-[#f8fafc] px-6 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingTemplate(null);
                  setIsCreatingNew(false);
                }}
              >
                Hủy
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={updateMutation.isPending || createMutation.isPending}
                onClick={handleSaveModal}
                className="bg-[#002b6b] text-white hover:bg-[#002257]"
              >
                {editingTemplate ? 'Lưu thay đổi' : 'Tạo mẫu mới'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
