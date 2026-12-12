'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getFaculties, getMajors } from '@/features/departments/api/departments.api';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification, notifyApiError } from '@/lib/notification';

import {
  archiveTemplate,
  copyTemplate,
  deleteTemplate,
  listTemplates,
  restoreTemplate,
} from '../../../api/template-library.api';
import type {
  CopyTemplateLibraryInput,
  TemplateLibraryItem,
  TemplateLibraryType,
} from '../../../types/template-library.types';
import type { TemplateScopeChoice } from '../../template-dialog';
import {
  formatTemplateScopeLabel,
  ITEMS_PER_PAGE,
  type TemplateSortField,
  TYPE_KEYS,
  TYPE_LABELS,
} from '../lib/template-library-constants';

function scopeValue(scope: TemplateScopeChoice) {
  if (scope.publicationScope === 'SCHOOL_WIDE') {
    return 'SCHOOL_WIDE';
  }
  return `${scope.publicationScope}:${scope.facultyCode ?? scope.majorCode}`;
}

function toScope(value: string, scopes: TemplateScopeChoice[]): CopyTemplateLibraryInput | null {
  const scope = scopes.find((option) => scopeValue(option) === value);
  if (!scope) {
    return null;
  }
  return {
    name: '',
    publicationScope: scope.publicationScope,
    facultyCode: scope.facultyCode,
    majorCode: scope.majorCode,
  };
}

export function useTemplateLibraryView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { user, isSystemAdmin, canRead, canCreate, canUpdate, canDelete } = useRbac();

  const hasReadPermission = canRead('CRITERIA');
  const canCreateCriteria = canCreate('CRITERIA');
  const canManage = canCreateCriteria && canUpdate('CRITERIA');
  const canDeleteTemplate = isSystemAdmin && canDelete('CRITERIA');

  const initialType = searchParams.get('type');
  const initialTemplateId = searchParams.get('templateId');
  const [activeType, setActiveType] = useState<TemplateLibraryType | 'ALL'>(
    TYPE_KEYS.includes(initialType as TemplateLibraryType)
      ? (initialType as TemplateLibraryType)
      : 'ALL',
  );
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState('');

  const [sortField, setSortField] = useState<TemplateSortField>('updatedAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_templates', 'list');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(ITEMS_PER_PAGE);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedType, setSelectedType] = useState<TemplateLibraryType>('CRITERIA');
  const [detailing, setDetailing] = useState<TemplateLibraryItem | null>(null);
  const [openedTemplateId, setOpenedTemplateId] = useState<string | null>(null);
  const [copying, setCopying] = useState<TemplateLibraryItem | null>(null);
  const [copyName, setCopyName] = useState('');
  const [copyScope, setCopyScope] = useState('');
  const [archiving, setArchiving] = useState<TemplateLibraryItem | null>(null);
  const [restoring, setRestoring] = useState<TemplateLibraryItem | null>(null);
  const [deleting, setDeleting] = useState<TemplateLibraryItem | null>(null);

  const scopesQuery = useQuery({
    queryKey: ['template-library', 'scopes', user?.id],
    queryFn: async () => {
      const roleCodes = user?.roleCodes ?? [];
      const scopes: TemplateScopeChoice[] = [];
      if (
        isSystemAdmin ||
        roleCodes.includes('SCHOOL_LEADERSHIP') ||
        roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE')
      ) {
        scopes.push({
          publicationScope: 'SCHOOL_WIDE',
          value: 'SCHOOL_WIDE',
          label: 'Toàn trường',
        });
      }
      if (
        isSystemAdmin ||
        roleCodes.includes('FACULTY_ADMINISTRATOR') ||
        roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')
      ) {
        const allowed = isSystemAdmin
          ? await getFaculties()
          : (user?.facultyCodes ?? []).map((code) => ({ code, name: code }));
        allowed.forEach((faculty) => {
          const cleanName = faculty.name.replace(/^Khoa\s+/i, '');
          scopes.push({
            publicationScope: 'DEPARTMENT',
            facultyCode: faculty.code,
            value: `DEPARTMENT:${faculty.code}`,
            label: `Khoa ${cleanName}`,
          });
        });
      }
      if (
        isSystemAdmin ||
        roleCodes.includes('MAJOR_HEAD') ||
        roleCodes.includes('KSTN_PROGRAM_COORDINATOR')
      ) {
        const allowed = isSystemAdmin
          ? await getMajors()
          : (user?.majorCodes ?? []).map((code) => ({ code, name: code }));
        allowed.forEach((major) => {
          const cleanName = major.name.replace(/^Ngành\s+/i, '');
          scopes.push({
            publicationScope: 'SECTOR',
            majorCode: major.code,
            value: `SECTOR:${major.code}`,
            label: `Ngành ${cleanName}`,
          });
        });
      }
      return scopes;
    },
    enabled: hasReadPermission,
  });

  const templatesQuery = useQuery({
    queryKey: ['template-library', includeArchived],
    queryFn: () => listTemplates(includeArchived),
    enabled: hasReadPermission,
  });

  const filteredTemplates = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    return (templatesQuery.data ?? []).filter((template) => {
      if (activeType !== 'ALL' && template.templateType !== activeType) {
        return false;
      }
      if (scopeFilter !== 'ALL' && template.publicationScope !== scopeFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      const haystack = `${template.name} ${template.description} ${formatTemplateScopeLabel(template)} ${TYPE_LABELS[template.templateType]}`;
      return haystack.toLocaleLowerCase('vi').includes(query);
    });
  }, [activeType, scopeFilter, search, templatesQuery.data]);

  const sortedTemplates = useMemo(() => {
    return [...filteredTemplates].sort((a, b) => {
      let cmp: number;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, 'vi');
      } else if (sortField === 'type') {
        cmp = TYPE_LABELS[a.templateType].localeCompare(TYPE_LABELS[b.templateType], 'vi');
      } else if (sortField === 'scope') {
        cmp = formatTemplateScopeLabel(a).localeCompare(formatTemplateScopeLabel(b), 'vi');
      } else {
        cmp = new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filteredTemplates, sortDirection, sortField]);

  const totalCount = sortedTemplates.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const visiblePageSize = totalCount <= 5 ? 5 : pageSize;

  const paginatedTemplates = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedTemplates.slice(start, start + pageSize);
  }, [page, pageSize, sortedTemplates]);

  useEffect(() => {
    if (!initialTemplateId || openedTemplateId === initialTemplateId || !templatesQuery.data) {
      return;
    }
    const found = templatesQuery.data.find((item) => item.id === initialTemplateId);
    if (found) {
      setOpenedTemplateId(initialTemplateId);
      router.push(
        `/dashboard/templates?editId=${encodeURIComponent(found.id)}&type=${found.templateType}&mode=view`,
      );
    }
  }, [initialTemplateId, openedTemplateId, router, templatesQuery.data]);

  useEffect(() => {
    setPage(1);
  }, [activeType, scopeFilter, search, includeArchived]);

  useEffect(() => {
    if (searchParams.get('editId')) {
      return;
    }
    syncWorkspaceQueryParam('type', activeType, 'ALL');
  }, [activeType, searchParams]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const handleSort = (field: TemplateSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'updatedAt' ? 'desc' : 'asc');
    }
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  const isFilterActive = Boolean(search.trim()) || scopeFilter !== 'ALL' || includeArchived;

  const handleResetFilters = () => {
    setPage(1);
    setSearch('');
    setScopeFilter('ALL');
    setIncludeArchived(false);
  };

  const copyMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: CopyTemplateLibraryInput }) =>
      copyTemplate(id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã tạo bản sao độc lập.');
      setCopying(null);
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể sao chép mẫu.' }),
  });

  const archiveMutation = useMutation({
    mutationFn: archiveTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã ẩn mẫu khỏi thư viện dùng chung.');
      setArchiving(null);
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể ẩn mẫu.' }),
  });

  const restoreMutation = useMutation({
    mutationFn: restoreTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã đưa mẫu trở lại thư viện.');
      setRestoring(null);
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể khôi phục mẫu.' }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTemplate,
    onSuccess: async (_data, deletedId) => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã xóa mẫu khỏi thư viện.');
      setDeleting(null);
      setDetailing((prev) => (prev?.id === deletedId ? null : prev));
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể xóa mẫu.' }),
  });

  const scopes = scopesQuery.data ?? [];
  const canManageLibrary = canManage && scopes.length > 0;
  const canManageTemplate = (template: TemplateLibraryItem): boolean => {
    if (!canUpdate('CRITERIA')) {
      return false;
    }
    if (isSystemAdmin) {
      return true;
    }
    if (template.publicationScope === 'SCHOOL_WIDE') {
      return scopes.some((s) => s.publicationScope === 'SCHOOL_WIDE');
    }
    if (template.publicationScope === 'DEPARTMENT') {
      return scopes.some(
        (s) =>
          s.publicationScope === 'DEPARTMENT' &&
          s.facultyCode?.toUpperCase() === template.facultyCode?.toUpperCase(),
      );
    }
    if (template.publicationScope === 'SECTOR') {
      return scopes.some(
        (s) =>
          s.publicationScope === 'SECTOR' &&
          s.majorCode?.toUpperCase() === template.majorCode?.toUpperCase(),
      );
    }
    return false;
  };
  const canCopyTemplate = (template: TemplateLibraryItem): boolean =>
    template.templateType === 'CRITERIA'
      ? canCreateCriteria && template.isActive
      : canManageLibrary;
  const selectedCopyScope = toScope(copyScope, scopes);
  const editId = searchParams.get('editId');

  const openCreate = () => {
    setSelectedType(activeType === 'ALL' ? 'CRITERIA' : activeType);
    setShowCreate(true);
  };

  const openEdit = (template: TemplateLibraryItem) => {
    router.push(
      `/dashboard/templates?editId=${encodeURIComponent(template.id)}&type=${template.templateType}&mode=edit`,
    );
  };

  const openDetail = (template: TemplateLibraryItem) => {
    router.push(
      `/dashboard/templates?editId=${encodeURIComponent(template.id)}&type=${template.templateType}&mode=view`,
    );
  };

  const openCopy = (template: TemplateLibraryItem) => {
    if (template.templateType === 'CRITERIA') {
      router.push(
        `/dashboard/scoring?action=create&libraryTemplateId=${encodeURIComponent(template.id)}`,
      );
      return;
    }
    setCopying(template);
    setCopyName(`${template.name} (bản sao)`);
    setCopyScope('');
  };

  const submitCopy = () => {
    if (!copying || !copyName.trim() || !selectedCopyScope) {
      return;
    }
    copyMutation.mutate({
      id: copying.id,
      input: {
        name: copyName.trim(),
        publicationScope: selectedCopyScope.publicationScope,
        facultyCode: selectedCopyScope.facultyCode,
        majorCode: selectedCopyScope.majorCode,
      },
    });
  };

  const error = templatesQuery.error
    ? getApiErrorMessage(templatesQuery.error, {
        fallback: 'Không thể tải thư viện mẫu. Hãy thử tải lại trang.',
      })
    : null;

  return {
    activeType,
    archiveMutation,
    archiving,
    canCopyTemplate,
    canCreateCriteria,
    canDeleteTemplate,
    canManage,
    canManageLibrary,
    canManageTemplate,
    copying,
    copyMutation,
    copyName,
    copyScope,
    deleteMutation,
    deleting,
    detailing,
    editId,
    error,
    handlePageSizeChange,
    handleResetFilters,
    handleSort,
    hasReadPermission,
    includeArchived,
    isFetching: templatesQuery.isFetching,
    isFilterActive,
    isLoading: templatesQuery.isPending,
    openCopy,
    openCreate,
    openDetail,
    openEdit,
    page,
    restoreMutation,
    restoring,
    scopeFilter,
    scopes,
    search,
    selectedType,
    setActiveType,
    setArchiving,
    setCopying,
    setCopyName,
    setCopyScope,
    setDeleting,
    setDetailing,
    setIncludeArchived,
    setPage,
    setRestoring,
    setScopeFilter,
    setSearch,
    setSelectedType,
    setShowCreate,
    setViewMode,
    showCreate,
    sortDirection,
    sortField,
    submitCopy,
    templates: paginatedTemplates,
    templatesQuery,
    totalCount,
    totalPages,
    viewMode,
    visiblePageSize,
  };
}

export type TemplateLibraryViewModel = ReturnType<typeof useTemplateLibraryView>;
