'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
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
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm text-[#191c1e] outline-none transition focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

const labelClass = 'mb-1.5 block text-xs font-semibold text-[#191c1e]';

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

export function ScoringDefinitionsLibraryView() {
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canCreate } = useRbac();

  const { data: templates = [], isLoading, error } = useQuery(criterionTemplatesQueryOptions());

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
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
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể xóa mẫu tiêu chí.' });
    },
  });

  const handleOpenEdit = (tpl: CriterionTemplateResponse) => {
    setEditingTemplate(tpl);
    setIsCreatingNew(false);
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

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const matchScope = scopeFilter === 'ALL' || t.publicationScope === scopeFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q);
      return matchScope && matchSearch;
    });
  }, [templates, scopeFilter, search]);

  const isModalOpen = Boolean(editingTemplate) || isCreatingNew;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
            THƯ VIỆN TIÊU CHÍ
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
            Thư viện mẫu tiêu chí
          </h1>
          <p className="mt-1 text-sm text-[#434651]">
            Quản lý các mẫu tiêu chí đánh giá và quy cách chấm điểm dùng chung cho các đợt xét
            tuyển.
          </p>
        </div>

        {canCreate('CRITERIA') && (
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-10 gap-1.5 bg-[#002b6b] text-white hover:bg-[#002257]"
          >
            <Plus className="size-4" /> Thêm mẫu tiêu chí
          </Button>
        )}
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#c4c6d2] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm mẫu theo tên, mã..."
            className="h-9 w-full rounded-lg border border-[#c4c6d2] pr-3 pl-9 text-xs outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-[#62656f]">Phạm vi:</span>
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#c4c6d2] bg-white px-2.5 text-xs text-[#191c1e] outline-none"
          >
            <option value="ALL">Tất cả phạm vi</option>
            <option value="SECTOR">Cấp Ngành</option>
            <option value="DEPARTMENT">Cấp Khoa</option>
            <option value="SCHOOL_WIDE">Toàn trường</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <TableSkeleton rows={4} label="Đang tải danh sách mẫu..." />
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-700">
          Không thể tải danh sách mẫu tiêu chí: {scoringErrorMessage(error)}
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-white p-12 text-center text-slate-500">
          <BookOpen className="mx-auto mb-2 size-8 text-slate-400" />
          <p className="text-sm font-semibold">Chưa có mẫu tiêu chí nào</p>
          <p className="mt-1 text-xs text-slate-400">
            Nhấn &quot;Thêm mẫu tiêu chí&quot; để tạo mẫu tiêu chí dùng chung đầu tiên.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTemplates.map((template) => {
            const canEdit = !template.isSystem || isSystemAdmin;

            return (
              <article
                key={template.id}
                className="flex flex-col justify-between rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-2xs transition hover:border-[#002b6b]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-[#002b6b]">{template.name}</h3>
                        {template.isSystem && (
                          <span className="rounded bg-[#d9e2ff] px-1.5 py-0.5 text-[10px] font-semibold text-[#002b6b]">
                            Hệ thống
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-slate-400">{template.code}</p>
                    </div>

                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getScopeBadgeColor(
                        template.publicationScope,
                      )}`}
                    >
                      {getScopeLabel(template.publicationScope)}
                    </span>
                  </div>

                  {template.description && (
                    <p className="line-clamp-2 text-xs text-[#434651]">{template.description}</p>
                  )}

                  <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-2.5 text-xs">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-[#62656f]">
                      <span>
                        Điểm tối đa:{' '}
                        <strong className="text-[#002b6b]">{template.maxScore}đ</strong>
                      </span>
                      <span>{template.inputSchema?.length ?? 0} trường dữ liệu</span>
                    </div>
                    <CriterionScoringSummary
                      inputSchema={template.inputSchema}
                      scoring={template.scoring}
                    />
                  </div>
                </div>

                {canEdit && (
                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#f1f5f9] pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenEdit(template)}
                      className="h-8 gap-1 text-xs text-[#002b6b] hover:bg-[#e9efff]"
                    >
                      <Edit2 className="size-3" /> Chỉnh sửa
                    </Button>
                    {!template.isSystem && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => deleteMutation.mutate(template.id)}
                        className="h-8 border-rose-200 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Template Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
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
                  className="w-full rounded-lg border border-[#c4c6d2] p-2.5 text-xs outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20"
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
