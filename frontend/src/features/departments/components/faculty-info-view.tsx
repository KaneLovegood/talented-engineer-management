'use client';

import { type QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveListToolbarLayout, DriveSearchInput } from '@/components/ui/drive-toolbar';
import { usePersistentViewMode } from '@/components/ui/view-mode-switch';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { getApiErrorMessage } from '@/lib/api-error';

import { deleteFaculty } from '../api/departments.api';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  majorsQueryOptions,
} from '../hooks/departments.queries';
import type { Faculty, Major } from '../types/departments.types';
import { FacultiesPageHeader, FacultiesTable, type FacultySortField } from './faculties-management';
import { FacultyDetailView } from './faculty-detail-view';
import { FacultyModal } from './faculty-modal';

export interface FacultyQuickLink {
  href: string;
  icon: LucideIcon;
  label: string;
}

interface FacultyInfoViewProps {
  canCreate?: boolean;
  canCreateMajors?: boolean;
  canDelete?: boolean;
  canDeleteMajors?: boolean;
  canManage?: boolean;
  canManageMajors?: boolean;
  canUpdate?: boolean;
  canUpdateMajors?: boolean;
  isAllScope: boolean;
  isFacultyScope?: boolean;
  queryClient?: QueryClient;
  quickLinks?: readonly FacultyQuickLink[];
  userFacultyCodes?: readonly string[];
}

export function FacultyInfoView({
  canCreate,
  canCreateMajors,
  canDelete,
  canDeleteMajors,
  canManage = false,
  canManageMajors = false,
  canUpdate,
  canUpdateMajors,
  isAllScope,
  queryClient,
  quickLinks = [],
  userFacultyCodes,
}: FacultyInfoViewProps) {
  const effectiveCanCreateFaculty = canCreate ?? canManage;
  const effectiveCanUpdateFaculty = canUpdate ?? canManage;
  const effectiveCanDeleteFaculty = canDelete ?? canManage;
  const effectiveCanCreateMajors = canCreateMajors ?? canManageMajors;
  const effectiveCanUpdateMajors = canUpdateMajors ?? canManageMajors;
  const effectiveCanDeleteMajors = canDeleteMajors ?? canManageMajors;
  const effectiveCanManageMajors =
    canManageMajors ||
    effectiveCanCreateMajors ||
    effectiveCanUpdateMajors ||
    effectiveCanDeleteMajors;
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;

  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<FacultySortField>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = usePersistentViewMode('kstn_view_mode_faculties', 'list');

  const [selectedFaculty, setSelectedFaculty] = useState<Faculty | null>(null);
  const [isFacultyModalOpen, setIsFacultyModalOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<Faculty | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = useMemo(() => facultiesQuery.data ?? [], [facultiesQuery.data]);

  const majorsQuery = useQuery(majorsQueryOptions());
  const majors = useMemo(() => majorsQuery.data ?? [], [majorsQuery.data]);

  const majorsByFaculty = useMemo(() => {
    const map = new Map<string, Major[]>();
    for (const major of majors) {
      const list = map.get(major.facultyCode);
      if (list) {
        list.push(major);
      } else {
        map.set(major.facultyCode, [major]);
      }
    }
    return map;
  }, [majors]);

  const filteredFaculties = useMemo(() => {
    let list = faculties;
    if (!isAllScope && userFacultyCodes && userFacultyCodes.length > 0) {
      list = list.filter((f) => userFacultyCodes.includes(f.code));
    }
    const q = search.trim().toLowerCase();
    if (!q) {
      return list;
    }
    return list.filter((f) => f.name.toLowerCase().includes(q) || f.code.toLowerCase().includes(q));
  }, [faculties, isAllScope, userFacultyCodes, search]);

  const handleSort = (field: FacultySortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortedFaculties = useMemo(() => {
    if (!filteredFaculties.length) {
      return [];
    }
    const list = [...filteredFaculties];
    list.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'code':
          comparison = (a.code || '').localeCompare(b.code || '', 'vi');
          break;
        case 'name':
          comparison = (a.name || '').localeCompare(b.name || '', 'vi');
          break;
        case 'majorCount': {
          const countA = (majorsByFaculty.get(a.code) ?? []).length;
          const countB = (majorsByFaculty.get(b.code) ?? []).length;
          comparison = countA - countB;
          break;
        }
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredFaculties, majorsByFaculty, sortDirection, sortField]);

  if (selectedFaculty) {
    return (
      <section className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-4">
        <div className="flex items-center gap-2">
          <BackButton
            onClick={() => setSelectedFaculty(null)}
            title="Quay lại danh sách khoa"
            aria-label="Quay lại danh sách khoa"
          />
          <span className="text-fg-muted text-xs font-medium sm:text-sm">Danh sách khoa</span>
        </div>
        <FacultyDetailView faculty={selectedFaculty} />
      </section>
    );
  }

  const handleDeleteFaculty = async () => {
    if (!deletingFaculty) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteFaculty(deletingFaculty.code);
      toast.success(`Đã xóa khoa ${deletingFaculty.name} (${deletingFaculty.code})`);
      setDeletingFaculty(null);
      await qc.invalidateQueries({ queryKey: departmentQueryKeys.faculties() });
      void getCurrentUser(true);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, { fallback: 'Không thể xóa khoa' }));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingFaculty(null);
    setIsFacultyModalOpen(true);
  };

  const isFilterActive = Boolean(search.trim());
  const error = facultiesQuery.error ? getApiErrorMessage(facultiesQuery.error) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="shrink-0">
        <DriveListToolbarLayout
          ariaLabel="Bộ lọc danh sách khoa"
          actions={
            <FacultiesPageHeader
              canManage={effectiveCanCreateFaculty}
              onOpenCreate={handleOpenCreate}
              onViewModeChange={setViewMode}
              viewMode={viewMode}
            />
          }
          isFilterActive={isFilterActive}
          onResetFilters={() => setSearch('')}
          tabs={
            quickLinks.length > 0 ? (
              <nav
                aria-label="Điều hướng nhanh đào tạo KSTN"
                className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible"
              >
                {quickLinks.map(({ href, icon: Icon, label }) => (
                  <Link
                    key={href}
                    href={href}
                    className="hover:text-accent focus-visible:ring-accent/40 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 shadow-2xs transition-colors outline-none hover:border-slate-300 hover:bg-slate-50 focus-visible:ring-2 sm:gap-2 sm:px-3.5 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                  >
                    <Icon aria-hidden="true" className="text-accent size-3.5 shrink-0" />
                    <span>{label}</span>
                  </Link>
                ))}
              </nav>
            ) : undefined
          }
          search={
            <DriveSearchInput
              value={search}
              onChange={setSearch}
              placeholder="Tìm theo mã hoặc tên khoa..."
              ariaLabel="Tìm kiếm khoa"
              className="sm:max-w-none md:max-w-none"
            />
          }
        />
      </div>

      {error && (
        <DismissibleNotice
          role="alert"
          className="border-danger/30 bg-danger/10 text-danger flex shrink-0 items-center justify-between gap-3 rounded-2xl border p-4 text-sm"
        >
          <span>{error}</span>
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill-sm"
            onClick={() => void facultiesQuery.refetch()}
          >
            Thử lại
          </Button>
        </DismissibleNotice>
      )}

      <FacultiesTable
        canCreate={effectiveCanCreateFaculty}
        canDelete={effectiveCanDeleteFaculty}
        canManage={effectiveCanUpdateFaculty}
        canManageMajors={effectiveCanManageMajors}
        faculties={sortedFaculties}
        isFetching={facultiesQuery.isFetching}
        isFilterActive={isFilterActive}
        isLoading={facultiesQuery.isLoading}
        majorsByFaculty={majorsByFaculty}
        onDelete={setDeletingFaculty}
        onEdit={(faculty) => {
          setEditingFaculty(faculty);
          setIsFacultyModalOpen(true);
        }}
        onOpenCreate={handleOpenCreate}
        onResetFilters={() => setSearch('')}
        onSort={handleSort}
        onViewDetail={setSelectedFaculty}
        sortDirection={sortDirection}
        sortField={sortField}
        viewMode={viewMode}
      />

      <FacultyModal
        isOpen={isFacultyModalOpen}
        onClose={() => {
          setIsFacultyModalOpen(false);
          setEditingFaculty(null);
        }}
        canCreateMajors={effectiveCanCreateMajors}
        canDeleteMajors={effectiveCanDeleteMajors}
        canManageFaculty={editingFaculty ? effectiveCanUpdateFaculty : effectiveCanCreateFaculty}
        canManageMajors={effectiveCanManageMajors}
        canUpdateMajors={effectiveCanUpdateMajors}
        faculty={editingFaculty}
        onSuccess={() => {
          void qc.invalidateQueries({ queryKey: departmentQueryKeys.faculties() });
          void qc.invalidateQueries({ queryKey: departmentQueryKeys.majors() });
          void getCurrentUser(true);
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deletingFaculty)}
        onClose={() => setDeletingFaculty(null)}
        onConfirm={handleDeleteFaculty}
        title="Xóa Khoa"
        description={`Bạn có chắc chắn muốn xóa khoa "${deletingFaculty?.name}" (${deletingFaculty?.code})? Thao tác này chỉ có thể thực hiện khi khoa không còn ngành.`}
        variant="danger"
        confirmText="Xóa khoa"
        isLoading={isDeleting}
      />
    </div>
  );
}
