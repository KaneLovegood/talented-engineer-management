'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Edit2,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Grid3X3,
  Info,
  Layers,
  Maximize2,
  Minimize2,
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
import type {
  AchievementAttributeField,
  AttributeFieldType,
} from '@/features/achievements/types/achievement.types';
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

function getFieldTypeLabel(type: AttributeFieldType): string {
  switch (type) {
    case 'select':
      return 'Danh sách lựa chọn';
    case 'number':
      return 'Dữ liệu số';
    case 'date':
      return 'Ngày tháng';
    case 'textarea':
      return 'Văn bản dài';
    case 'text':
    default:
      return 'Văn bản ngắn';
  }
}

export function ScoringDefinitionsLibraryView() {
  const queryClient = useQueryClient();
  const { isSystemAdmin, canCreate } = useRbac();

  const { data: templates = [], isLoading, error } = useQuery(criterionTemplatesQueryOptions());

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Preview / Detail Panel state (non-modal)
  const [previewTemplate, setPreviewTemplate] = useState<CriterionTemplateResponse | null>(null);

  // Layout mode for detail/edit: 'side' (2 cột) | 'full' (toàn màn hình)
  const [detailLayout, setDetailLayout] = useState<'side' | 'full'>('side');

  // Delete Confirmation State
  const [deletingTemplate, setDeletingTemplate] = useState<CriterionTemplateResponse | null>(null);

  // Create / Edit Template State (non-modal)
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

  // Feedback when copying code slug
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const isEditingOrCreating = Boolean(editingTemplate) || isCreatingNew;
  const activePanelTemplate = editingTemplate ?? previewTemplate;
  const hasActiveDetail = Boolean(previewTemplate) || isEditingOrCreating;

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateCriterionTemplateInput }) =>
      updateCriterionTemplate(id, input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criterionTemplates() });
      notification.success('Đã cập nhật mẫu tiêu chí thành công.');
      setEditingTemplate(null);
      setPreviewTemplate(updated);
    },
    onError: (err) => {
      notifyApiError(err, { fallback: 'Không thể cập nhật mẫu tiêu chí.' });
    },
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateCriterionTemplateInput) => createCriterionTemplate(input),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criterionTemplates() });
      notification.success('Đã tạo mẫu tiêu chí mới thành công.');
      setIsCreatingNew(false);
      setPreviewTemplate(created);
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
      if (
        deletingTemplate &&
        (previewTemplate?.id === deletingTemplate.id || editingTemplate?.id === deletingTemplate.id)
      ) {
        setPreviewTemplate(null);
        setEditingTemplate(null);
      }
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

  const handleDuplicate = (tpl: CriterionTemplateResponse) => {
    setEditingTemplate(null);
    setIsCreatingNew(true);
    setPreviewTemplate(null);
    setName(`${tpl.name} (Bản sao)`);
    setDescription(tpl.description || '');
    setCategory(tpl.category);
    setPublicationScope(tpl.publicationScope);
    setMaxScore(tpl.maxScore);
    setWeight(tpl.weight ?? 1);
    setFallbackScore(tpl.fallbackScore ?? 0);
    setIsMandatory(Boolean(tpl.isMandatory));
    setFields(tpl.inputSchema ? JSON.parse(JSON.stringify(tpl.inputSchema)) : []);
    setScoringGroups(tpl.scoring?.groups ? JSON.parse(JSON.stringify(tpl.scoring.groups)) : []);
    notification.info('Đã nhân bản cấu hình tiêu chí. Vui lòng kiểm tra và lưu lại mẫu mới.');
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

  const handleCloseDetail = () => {
    setPreviewTemplate(null);
    setEditingTemplate(null);
    setIsCreatingNew(false);
  };

  const handleCancelEdit = () => {
    if (editingTemplate) {
      setPreviewTemplate(editingTemplate);
      setEditingTemplate(null);
    } else {
      handleCloseDetail();
    }
  };

  const handleSelectTemplate = (template: CriterionTemplateResponse) => {
    if (isEditingOrCreating) {
      setEditingTemplate(null);
      setIsCreatingNew(false);
    }
    setPreviewTemplate(template);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      notification.success(`Đã sao chép mã tiêu chí: ${code}`);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Fallback if clipboard API is blocked
    }
  };

  const handleSaveForm = () => {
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

  // Render detail panel header & view mode toggles
  const renderDetailHeader = (title: string, subtitle?: React.ReactNode) => (
    <div className="flex items-center justify-between border-b border-slate-200 bg-[#f8fafc] px-6 py-4">
      <div className="min-w-0 pr-3">
        <h2 className="truncate text-base font-bold text-[#002b6b]">{title}</h2>
        {subtitle && <div className="mt-0.5 text-xs text-slate-500">{subtitle}</div>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setDetailLayout((prev) => (prev === 'side' ? 'full' : 'side'))}
          className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
          title={
            detailLayout === 'side'
              ? 'Mở rộng thành tab riêng toàn màn hình'
              : 'Thu nhỏ về dạng 2 cột kế bên'
          }
        >
          {detailLayout === 'side' ? (
            <>
              <Maximize2 className="size-3.5" />
              <span className="hidden sm:inline">Phóng to</span>
            </>
          ) : (
            <>
              <Minimize2 className="size-3.5" />
              <span className="hidden sm:inline">Thu nhỏ</span>
            </>
          )}
        </Button>

        <button
          type="button"
          onClick={isEditingOrCreating ? handleCancelEdit : handleCloseDetail}
          className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          title="Đóng"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );

  // Render preview content (rich information display)
  const renderPreviewContent = (template: CriterionTemplateResponse) => {
    const categoryInfo = getCategoryInfo(template.category);
    const scopeBadge = getScopeBadge(template.publicationScope);
    const canEdit = !template.isSystem || isSystemAdmin;
    const groups = template.scoring?.groups ?? [];
    const scoringMethods = Array.from(new Set(groups.map((g) => g.method)));
    const inputFields = template.inputSchema ?? [];

    return (
      <div className="flex h-full flex-col">
        {/* Detail Panel Top Header */}
        <div className="flex items-start justify-between border-b border-slate-200 bg-[#f8fafc] px-6 py-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <div
              className={`grid size-11 shrink-0 place-items-center rounded-xl border ${categoryInfo.badgeClass}`}
            >
              {React.createElement(categoryInfo.icon, {
                className: 'size-5.5',
              })}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-lg font-bold text-[#002b6b]" title={template.name}>
                  {template.name}
                </h2>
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
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${scopeBadge.className}`}
                >
                  {scopeBadge.label}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{categoryInfo.label}</span>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(template.code)}
                  className="inline-flex items-center gap-1 rounded font-mono text-[11px] font-medium text-slate-600 hover:text-[#002b6b] hover:underline"
                  title="Nhấn để sao chép mã tiêu chí"
                >
                  <code>#{template.code}</code>
                  {copiedCode === template.code ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Copy className="size-3 text-slate-400" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="ml-2 flex shrink-0 items-center gap-1.5">
            {canEdit && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenEdit(template)}
                className="h-8 gap-1.5 bg-[#002b6b] px-3 text-xs font-semibold text-white shadow-2xs hover:bg-[#1a428a]"
              >
                <Edit2 className="size-3.5" /> Sửa
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleDuplicate(template)}
              className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              title="Tạo bản sao từ mẫu này"
            >
              <Copy className="size-3.5" />
              <span className="hidden sm:inline">Nhân bản</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailLayout((prev) => (prev === 'side' ? 'full' : 'side'))}
              className="h-8 px-2 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
              title={detailLayout === 'side' ? 'Mở rộng tab riêng' : 'Thu nhỏ 2 cột'}
            >
              {detailLayout === 'side' ? (
                <Maximize2 className="size-3.5" />
              ) : (
                <Minimize2 className="size-3.5" />
              )}
            </Button>

            <button
              type="button"
              onClick={handleCloseDetail}
              className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              title="Đóng chi tiết"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body with Comprehensive Information */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
          {/* Section 1: Score Metric Cards */}
          <div>
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-800 uppercase">
              <Sliders className="size-4 text-[#002b6b]" />
              Thông số tính điểm cốt lõi
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50/50 to-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-semibold text-slate-500">Điểm tối đa</span>
                <span className="font-mono text-xl font-bold text-[#002b6b]">
                  {template.maxScore}đ
                </span>
                <span className="mt-0.5 block text-[10px] text-slate-400">Giới hạn trần</span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Trọng số (Hệ số)
                </span>
                <span className="font-mono text-xl font-bold text-slate-800">
                  x{template.weight ?? 1}
                </span>
                <span className="mt-0.5 block text-[10px] text-slate-400">Nhân vào điểm tổng</span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Điểm mặc định
                </span>
                <span className="font-mono text-xl font-bold text-slate-800">
                  {template.fallbackScore ?? 0}đ
                </span>
                <span className="mt-0.5 block text-[10px] text-slate-400">Khi không đạt mốc</span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <span className="block text-[11px] font-semibold text-slate-500">Quy định nộp</span>
                <div className="mt-1">
                  {template.isMandatory ? (
                    <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-1 text-xs font-bold text-rose-700">
                      Bắt buộc nộp
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
                      Tùy chọn nộp
                    </span>
                  )}
                </div>
                <span className="mt-1 block text-[10px] text-slate-400">Yêu cầu hồ sơ</span>
              </div>
            </div>

            {/* Quick config meta tags */}
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-600">
              <span className="font-semibold text-slate-700">Cơ chế áp dụng:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {scoringMethods.map((m) => (
                  <span
                    key={m}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-[#002b6b]"
                  >
                    {m === 'TIERS' && <Layers className="size-3" />}
                    {m === 'MATRIX' && <Grid3X3 className="size-3" />}
                    {m === 'LINEAR' && <Sliders className="size-3" />}
                    {m === 'TIERS' && 'Phân bậc'}
                    {m === 'MATRIX' && 'Ma trận 2 chiều'}
                    {m === 'LINEAR' && 'Tuyến tính'}
                  </span>
                ))}
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5">
                  {template.allowMultipleEvidence
                    ? 'Cho phép nộp nhiều minh chứng'
                    : 'Một minh chứng duy nhất'}
                </span>
                {template.facultyCode && (
                  <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5">
                    Khoa: <strong>{template.facultyCode}</strong>
                  </span>
                )}
                {template.majorCode && (
                  <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5">
                    Ngành: <strong>{template.majorCode}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Description (if available) */}
          {template.description && (
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 text-slate-700">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 size-4 shrink-0 text-[#002b6b]" />
                <div>
                  <h4 className="font-bold text-[#002b6b]">Mô tả & Hướng dẫn tiêu chí:</h4>
                  <p className="mt-1 leading-relaxed text-slate-700">{template.description}</p>
                </div>
              </div>
            </div>
          )}

          {/* Section 3: Input Schema Fields (Complete details with options) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
                <FileText className="size-4 text-[#002b6b]" />
                Các trường dữ liệu sinh viên cần khai báo ({inputFields.length})
              </h3>
              <span className="text-[11px] text-slate-400">
                Dùng làm tham số đầu vào để tính điểm
              </span>
            </div>

            {inputFields.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-slate-400 italic">
                Mẫu tiêu chí này chưa cấu hình trường thông tin thu thập nào.
              </div>
            ) : (
              <div className="space-y-2.5">
                {inputFields.map((field, fIdx) => {
                  const typeLabel = getFieldTypeLabel(field.type);
                  const hasOptions = Array.isArray(field.options) && field.options.length > 0;
                  const validation = field.validation;
                  const hasValidation =
                    validation &&
                    (validation.min !== undefined ||
                      validation.max !== undefined ||
                      validation.step !== undefined);

                  return (
                    <div
                      key={field.key || fIdx}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-slate-300"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{field.label}</span>
                            {field.required ? (
                              <span className="rounded-md border border-rose-200/60 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                                Bắt buộc *
                              </span>
                            ) : (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                Tùy chọn
                              </span>
                            )}
                          </div>
                          <span className="mt-0.5 inline-block font-mono text-[11px] text-slate-400">
                            Khóa dữ liệu: <code className="text-slate-600">{field.key}</code>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                            {typeLabel} ({field.type})
                          </span>
                        </div>
                      </div>

                      {field.placeholder && (
                        <p className="mt-2 text-[11px] text-slate-500 italic">
                          Gợi ý nhập: &ldquo;{field.placeholder}&rdquo;
                        </p>
                      )}

                      {/* Display Allowed Options for Select fields */}
                      {hasOptions && (
                        <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                          <span className="mb-1.5 block text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Các lựa chọn hợp lệ ({field.options!.length}):
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {field.options!.map((opt, oIdx) => (
                              <span
                                key={oIdx}
                                className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#002b6b] shadow-2xs"
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Validation rules */}
                      {hasValidation && (
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500">
                          {validation.min !== undefined && (
                            <span className="rounded bg-slate-100 px-2 py-0.5">
                              Tối thiểu: <strong>{validation.min}</strong>
                            </span>
                          )}
                          {validation.max !== undefined && (
                            <span className="rounded bg-slate-100 px-2 py-0.5">
                              Tối đa: <strong>{validation.max}</strong>
                            </span>
                          )}
                          {validation.step !== undefined && (
                            <span className="rounded bg-slate-100 px-2 py-0.5">
                              Bước nhảy: <strong>{validation.step}</strong>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 4: Full Scoring Rules Engine Breakdown */}
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
                <FileSpreadsheet className="size-4 text-[#002b6b]" />
                Bảng quy tắc tính điểm chi tiết
              </h3>
              <span className="text-[11px] text-slate-400">Tự động khớp điểm theo dữ liệu</span>
            </div>

            <CriterionScoringSummary
              inputSchema={template.inputSchema}
              scoring={template.scoring}
            />
          </div>

          {/* Section 5: Technical Details Card */}
          <div className="space-y-1 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-[11px] text-slate-500">
            <div className="flex justify-between">
              <span>Mã mẫu (Slug):</span>
              <span className="font-mono font-bold text-slate-700">{template.code}</span>
            </div>
            <div className="flex justify-between">
              <span>Mã ID hệ thống:</span>
              <span className="font-mono text-slate-600">{template.id}</span>
            </div>
            <div className="flex justify-between">
              <span>Loại tiêu chí:</span>
              <span>
                {template.isSystem ? 'Tiêu chí gốc hệ thống' : 'Tiêu chí do người dùng tạo'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer with sticky action buttons */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-[#f8fafc] px-6 py-3.5">
          <span className="text-xs text-slate-500">
            Mã mẫu: <code className="font-mono font-bold text-slate-700">{template.code}</code>
          </span>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCloseDetail}>
              Đóng
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleDuplicate(template)}
              className="gap-1.5"
            >
              <Copy className="size-3.5" /> Nhân bản
            </Button>
            {canEdit && (
              <Button
                type="button"
                size="sm"
                onClick={() => handleOpenEdit(template)}
                className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
              >
                <Edit2 className="mr-1.5 size-3.5" /> Chỉnh sửa mẫu này
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // Render Edit / Create Form
  const renderEditFormContent = () => {
    return (
      <div className="flex h-full flex-col">
        {renderDetailHeader(
          editingTemplate ? `Chỉnh sửa mẫu: ${editingTemplate.name}` : 'Thêm mẫu tiêu chí mới',
          editingTemplate ? (
            <span className="font-mono font-medium">Mã: {editingTemplate.code}</span>
          ) : (
            'Khởi tạo mẫu tiêu chí chuẩn hóa dùng chung'
          ),
        )}

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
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
                onChange={(e) =>
                  setCategory(e.target.value as 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER')
                }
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
        <div className="flex items-center justify-end gap-2 border-t border-[#e2e8f0] bg-[#f8fafc] px-6 py-3.5">
          <Button type="button" variant="outline" size="sm" onClick={handleCancelEdit}>
            Hủy
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={updateMutation.isPending || createMutation.isPending}
            onClick={handleSaveForm}
            className="bg-[#002b6b] text-white hover:bg-[#002257]"
          >
            {editingTemplate ? 'Lưu thay đổi' : 'Tạo mẫu mới'}
          </Button>
        </div>
      </div>
    );
  };

  // Render Grid or List helper
  const renderTemplatesGrid = (isSplit: boolean) => {
    if (isLoading) {
      return <TableSkeleton rows={4} label="Đang tải danh sách mẫu..." />;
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
              onClick={resetFilters}
              className="mt-4 text-xs font-semibold"
            >
              <RotateCcw className="mr-1.5 size-3.5" /> Bỏ lọc
            </Button>
          )}
        </div>
      );
    }

    // When in 2-column mode (isSplit === true): Render streamlined, compact card list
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
            const isSelected = activePanelTemplate?.id === template.id;

            return (
              <article
                key={template.id}
                onClick={() => handleSelectTemplate(template)}
                className={`group relative flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition-all duration-150 ${
                  isSelected
                    ? 'border-l-4 border-[#002b6b] border-l-[#002b6b] bg-[#edf3ff]/50 shadow-xs ring-2 ring-[#002b6b]/20'
                    : 'border-slate-200 bg-white shadow-2xs hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="space-y-2">
                  {/* Top: Icon + Title + Scope */}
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
                            isSelected
                              ? 'text-[#002b6b]'
                              : 'text-slate-900 group-hover:text-[#002b6b]'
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

                  {/* Compact Metrics Row */}
                  <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-[#002b6b]">🎯 {template.maxScore}đ</span>
                      <span>•</span>
                      <span>⚖️ x{template.weight ?? 1}</span>
                      <span>•</span>
                      <span>📋 {inputFields.length} trường</span>
                    </div>

                    <div className="flex items-center gap-1">
                      {scoringMethods.map((m) => (
                        <span
                          key={m}
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-[#002b6b]"
                        >
                          {m === 'TIERS' ? 'Bậc' : m === 'MATRIX' ? 'Ma trận' : 'T.tính'}
                        </span>
                      ))}
                      {isSelected ? (
                        <ChevronRight className="size-3.5 text-[#002b6b]" />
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

    // When NOT in split mode: Render full 3-column card grid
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
              onClick={() => handleSelectTemplate(template)}
              className="group relative flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#002b6b]/40 hover:shadow-md"
            >
              <div className="space-y-3.5">
                {/* Card Top */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`grid size-10 shrink-0 place-items-center rounded-xl border ${category.badgeClass}`}
                    >
                      <CategoryIcon className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <h3
                        className="truncate text-sm font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]"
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

                {/* Description snippet */}
                {template.description && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {template.description}
                  </p>
                )}

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 border-y border-slate-100 py-2.5 text-center">
                  <div>
                    <span className="block text-[10px] font-semibold text-slate-400 uppercase">
                      Điểm tối đa
                    </span>
                    <span className="font-mono text-xs font-bold text-[#002b6b]">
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

                {/* Methods summary */}
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                  <div className="flex items-center gap-1">
                    {scoringMethods.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-[#002b6b]"
                      >
                        {m === 'TIERS' && <Layers className="size-2.5" />}
                        {m === 'MATRIX' && <Grid3X3 className="size-2.5" />}
                        {m === 'LINEAR' && <Sliders className="size-2.5" />}
                        {m === 'TIERS' && 'Phân bậc'}
                        {m === 'MATRIX' && 'Ma trận'}
                        {m === 'LINEAR' && 'Tuyến tính'}
                      </span>
                    ))}
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">#{template.code}</span>
                </div>
              </div>

              {/* Card Actions Footer */}
              <div
                className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectTemplate(template)}
                  className="h-8 gap-1.5 border-slate-200 text-xs font-semibold text-slate-700 hover:border-[#002b6b] hover:bg-[#edf3ff] hover:text-[#002b6b]"
                >
                  <Eye className="size-3.5" /> Xem chi tiết quy tắc
                </Button>

                <div className="flex items-center gap-1">
                  {canEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenEdit(template)}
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
                    onClick={() => handleDuplicate(template)}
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
                      onClick={() => setDeletingTemplate(template)}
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
  };

  // Render Template Cards List Container with Search Bar
  const renderTemplatesList = (isSplit: boolean) => {
    return (
      <div className="space-y-4">
        {/* Filter and Search Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className={`flex flex-col gap-3 ${isSplit ? '' : 'md:flex-row md:items-center'}`}>
            {/* Search box */}
            <div className={`relative min-w-[200px] ${isSplit ? 'w-full' : 'flex-[2]'}`}>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm kiếm theo tên, mã hoặc mô tả..."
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

            <div
              className={`flex items-center gap-2 ${isSplit ? 'flex-col sm:flex-row' : 'flex-1'}`}
            >
              {/* Category dropdown */}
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

              {/* Scope dropdown */}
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

              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-10 shrink-0 gap-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  title="Đặt lại bộ lọc"
                >
                  <RotateCcw className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {renderTemplatesGrid(isSplit)}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <span>Tiêu chí đánh giá</span>
            <span>•</span>
            <span className="text-[#002b6b]">Thư viện dùng chung</span>
          </div>
          <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-[#002b6b] sm:text-3xl">
            Thư viện tiêu chí mẫu
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-slate-600 sm:text-sm">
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

      {/* Sub Tabs Bar when a template or form is open */}
      {hasActiveDetail && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-2xs">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                if (detailLayout === 'full') {
                  setDetailLayout('side');
                }
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                detailLayout === 'side'
                  ? 'bg-slate-100 text-slate-800'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
              }`}
            >
              <BookOpen className="size-3.5" />
              Danh sách ({filteredTemplates.length})
            </button>

            <div className="flex items-center gap-1.5 rounded-lg border border-[#c6d7fe] bg-[#edf3ff] px-3 py-1.5 text-xs font-semibold text-[#002b6b]">
              {isCreatingNew ? (
                <>
                  <Plus className="size-3.5" />
                  <span>Tạo mẫu mới</span>
                </>
              ) : editingTemplate ? (
                <>
                  <Edit2 className="size-3.5" />
                  <span className="max-w-[220px] truncate">Sửa: {editingTemplate.name}</span>
                </>
              ) : (
                <>
                  <Eye className="size-3.5" />
                  <span className="max-w-[220px] truncate">Chi tiết: {previewTemplate?.name}</span>
                </>
              )}
              <button
                type="button"
                onClick={handleCloseDetail}
                className="ml-1 rounded-md p-0.5 text-slate-400 hover:bg-blue-200/60 hover:text-slate-700"
                title="Đóng tab này"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Layout Mode Toggles */}
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailLayout('side')}
              className={`h-7.5 gap-1.5 px-2.5 text-xs font-semibold ${
                detailLayout === 'side'
                  ? 'bg-slate-200/80 text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Xem dạng 2 cột kế bên nhau"
            >
              <span className="hidden sm:inline">2 cột kế bên</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDetailLayout('full')}
              className={`h-7.5 gap-1.5 px-2.5 text-xs font-semibold ${
                detailLayout === 'full'
                  ? 'bg-slate-200/80 text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Mở rộng thành tab riêng toàn màn hình"
            >
              <Maximize2 className="size-3.5" />
              <span className="hidden sm:inline">Toàn màn hình</span>
            </Button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {hasActiveDetail && detailLayout === 'full' ? (
        /* FULL TAB VIEW (Toàn màn hình) */
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCloseDetail}
              className="gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#002b6b]"
            >
              <ArrowLeft className="size-3.5" /> Quay lại danh sách mẫu
            </Button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {isEditingOrCreating
              ? renderEditFormContent()
              : previewTemplate && renderPreviewContent(previewTemplate)}
          </div>
        </div>
      ) : hasActiveDetail && detailLayout === 'side' ? (
        /* MASTER-DETAIL 2-COLUMN VIEW */
        <div className="flex flex-col items-start gap-5 lg:flex-row">
          {/* Left Column: List */}
          <div className="w-full shrink-0 space-y-4 lg:w-[400px] xl:w-[440px]">
            {renderTemplatesList(true)}
          </div>

          {/* Right Column: Detail / Edit Panel */}
          <div className="sticky top-20 flex w-full flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md lg:max-h-[calc(100vh-6.5rem)]">
            {isEditingOrCreating
              ? renderEditFormContent()
              : previewTemplate && renderPreviewContent(previewTemplate)}
          </div>
        </div>
      ) : (
        /* REGULAR FULL GRID VIEW (No active detail) */
        renderTemplatesList(false)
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
    </div>
  );
}
