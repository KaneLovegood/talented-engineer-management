'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import {
  createCriterionTemplate,
  deleteCriterionTemplate,
  updateCriterionTemplate,
} from '@/features/scoring/api/scoring.api';
import { slugifyKey } from '@/features/scoring/components/scoring-criteria/criterion/custom-criterion-fields-editor';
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

export type TemplateCategory = 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER';
export type DetailLayout = 'side' | 'full';

export function useDefinitionsLibrary() {
  const queryClient = useQueryClient();

  const { data: templates = [], isLoading, error } = useQuery(criterionTemplatesQueryOptions());

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const [previewTemplate, setPreviewTemplate] = useState<CriterionTemplateResponse | null>(null);
  const [detailLayout, setDetailLayout] = useState<DetailLayout>('side');
  const [deletingTemplate, setDeletingTemplate] = useState<CriterionTemplateResponse | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<CriterionTemplateResponse | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('ACADEMIC');
  const [publicationScope, setPublicationScope] = useState<PublicationScope>('SECTOR');
  const [maxScore, setMaxScore] = useState(10);
  const [weight, setWeight] = useState(1);
  const [isMandatory, setIsMandatory] = useState(false);
  const [fields, setFields] = useState<AchievementAttributeField[]>([]);
  const [scoringGroups, setScoringGroups] = useState<ScoringGroup[]>([]);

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

  const fillFormFromTemplate = (tpl: CriterionTemplateResponse, nextName?: string) => {
    setName(nextName ?? tpl.name);
    setDescription(tpl.description || '');
    setCategory(tpl.category);
    setPublicationScope(tpl.publicationScope);
    setMaxScore(tpl.maxScore);
    setWeight(tpl.weight ?? 1);
    setIsMandatory(Boolean(tpl.isMandatory));
    setFields(tpl.inputSchema ? JSON.parse(JSON.stringify(tpl.inputSchema)) : []);
    setScoringGroups(tpl.scoring?.groups ? JSON.parse(JSON.stringify(tpl.scoring.groups)) : []);
  };

  const handleOpenEdit = (tpl: CriterionTemplateResponse) => {
    setEditingTemplate(tpl);
    setIsCreatingNew(false);
    setPreviewTemplate(null);
    fillFormFromTemplate(tpl);
  };

  const handleDuplicate = (tpl: CriterionTemplateResponse) => {
    setEditingTemplate(null);
    setIsCreatingNew(true);
    setPreviewTemplate(null);
    fillFormFromTemplate(tpl, `${tpl.name} (Bản sao)`);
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

  return {
    templates,
    isLoading,
    error,
    search,
    setSearch,
    scopeFilter,
    setScopeFilter,
    categoryFilter,
    setCategoryFilter,
    previewTemplate,
    setPreviewTemplate,
    detailLayout,
    setDetailLayout,
    deletingTemplate,
    setDeletingTemplate,
    editingTemplate,
    isCreatingNew,
    name,
    setName,
    description,
    setDescription,
    category,
    setCategory,
    publicationScope,
    setPublicationScope,
    maxScore,
    setMaxScore,
    weight,
    setWeight,
    isMandatory,
    setIsMandatory,
    fields,
    setFields,
    scoringGroups,
    copiedCode,
    isEditingOrCreating,
    activePanelTemplate,
    hasActiveDetail,
    updateMutation,
    createMutation,
    deleteMutation,
    handleOpenEdit,
    handleDuplicate,
    handleOpenCreate,
    handleCloseDetail,
    handleCancelEdit,
    handleSelectTemplate,
    handleCopyCode,
    handleSaveForm,
    handleScoringGroupChange,
    handleScoringGroupRemove,
    filteredTemplates,
    hasActiveFilters,
    resetFilters,
  };
}

export type DefinitionsLibrary = ReturnType<typeof useDefinitionsLibrary>;
