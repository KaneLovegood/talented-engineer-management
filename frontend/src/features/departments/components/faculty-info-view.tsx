'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Eye, type LucideIcon, Plus, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DriveResetFilterButton, DriveSearchInput } from '@/components/ui/drive-toolbar';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import { deleteFaculty } from '../api/departments.api';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  majorsQueryOptions,
} from '../hooks/departments.queries';
import type { Faculty } from '../types/departments.types';
import { FacultyDetailView } from './faculty-detail-view';
import { FacultyModal } from './faculty-modal';

export interface FacultyQuickLink {
  href: string;
  icon: LucideIcon;
  label: string;
}

interface FacultyInfoViewProps {
  canManage?: boolean;
  canManageMajors?: boolean;
  isAllScope: boolean;
  isFacultyScope?: boolean;
  queryClient?: any;
  quickLinks?: readonly FacultyQuickLink[];
  userFacultyCodes?: readonly string[];
}

export function FacultyInfoView({
  canManage = false,
  canManageMajors = false,
  isAllScope,
  queryClient,
  quickLinks = [],
  userFacultyCodes,
}: FacultyInfoViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;

  const [search, setSearch] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState<Faculty | null>(null);
  const [isFacultyModalOpen, setIsFacultyModalOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<Faculty | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const majorsQuery = useQuery(majorsQueryOptions());
  const majors = majorsQuery.data ?? [];
  // Filter faculties by scope and search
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

  // Major count map by faculty code
  const majorCountByFaculty = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of majors) {
      map.set(m.facultyCode, (map.get(m.facultyCode) ?? 0) + 1);
    }
    return map;
  }, [majors]);

  if (selectedFaculty) {
    return (
      <section className="space-y-4">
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
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Không thể xóa khoa');
    } finally {
      setIsDeleting(false);
    }
  };

  const isFilterActive = Boolean(search.trim());
  const addButton = canManage ? (
    <Button
      type="button"
      variant="drive-primary"
      shape="pill"
      size="pill-sm"
      title="Thêm khoa mới"
      aria-label="Thêm khoa mới"
      onClick={() => {
        setEditingFaculty(null);
        setIsFacultyModalOpen(true);
      }}
      className="shadow-2xs"
    >
      <Plus className="size-4" />
      <span>Thêm khoa mới</span>
    </Button>
  ) : null;

  return (
    <div className="space-y-4">
      {/* Header & Thanh tìm kiếm chuẩn Google Drive */}
      <div className="flex flex-col gap-3">
        {quickLinks.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <nav
                aria-label="Điều hướng nhanh đào tạo KSTN"
                className="flex flex-wrap items-center gap-1.5"
              >
                {quickLinks.map(({ href, icon: Icon, label }) => (
                  <Link
                    key={href}
                    href={href}
                    className="hover:text-accent focus-visible:ring-accent/40 inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors outline-none hover:border-slate-300 hover:bg-slate-50 focus-visible:ring-2 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
                  >
                    <Icon aria-hidden="true" className="text-accent size-3.5 shrink-0" />
                    <span>{label}</span>
                  </Link>
                ))}
              </nav>
              {addButton}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <DriveSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Tìm theo mã hoặc tên khoa..."
                ariaLabel="Tìm kiếm khoa"
              />
              {isFilterActive && <DriveResetFilterButton onClick={() => setSearch('')} />}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <DriveSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Tìm theo mã hoặc tên khoa..."
                ariaLabel="Tìm kiếm khoa"
              />
              {isFilterActive && <DriveResetFilterButton onClick={() => setSearch('')} />}
            </div>
            {addButton}
          </div>
        )}
      </div>

      {/* Faculties Table */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <div className="overflow-x-auto">
          <table
            aria-busy={facultiesQuery.isFetching}
            className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm"
          >
            <thead className="table-header-brand border-b text-xs font-semibold sm:text-sm">
              <tr>
                <th className="w-14 px-4 py-2.5 text-center">STT</th>
                <th className="w-28 px-4 py-2.5">Mã khoa</th>
                <th className="px-4 py-2.5">Tên khoa</th>
                <th className="w-36 px-4 py-2.5 text-center">Số ngành</th>
                <th className="w-64 px-4 py-2.5 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {facultiesQuery.isLoading ? (
                <TableRowsSkeleton columns={5} rows={5} />
              ) : filteredFaculties.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Không tìm thấy khoa nào phù hợp
                  </td>
                </tr>
              ) : (
                filteredFaculties.map((faculty, idx) => {
                  const majorCount = majorCountByFaculty.get(faculty.code) ?? 0;
                  return (
                    <tr
                      key={faculty.code}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-4 py-3.5 text-center text-xs text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                          {faculty.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                        {faculty.name}
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                          {majorCount} ngành
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setSelectedFaculty(faculty)}
                            className="h-7 px-2 text-blue-800 hover:bg-blue-50"
                          >
                            <Eye className="size-3.5" />
                            <span className="ml-1 text-[11px]">Chi tiết</span>
                          </Button>
                          {(canManage || canManageMajors) && (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => {
                                setEditingFaculty(faculty);
                                setIsFacultyModalOpen(true);
                              }}
                              className="h-7 px-2 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                              title={canManage ? 'Chỉnh sửa khoa và ngành' : 'Xem và quản lý ngành'}
                            >
                              {canManage ? (
                                <Edit2 className="size-3.5" />
                              ) : (
                                <Search className="size-3.5" />
                              )}
                              <span className="ml-1 text-[11px]">
                                {canManage ? 'Sửa' : 'Ngành'}
                              </span>
                            </Button>
                          )}
                          {canManage && (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => setDeletingFaculty(faculty)}
                              className="h-7 px-2 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/40"
                              title="Xóa khoa"
                            >
                              <Trash2 className="size-3.5" />
                              <span className="ml-1 text-[11px]">Xóa</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal create / update */}
      <FacultyModal
        isOpen={isFacultyModalOpen}
        onClose={() => {
          setIsFacultyModalOpen(false);
          setEditingFaculty(null);
        }}
        canManageFaculty={canManage}
        canManageMajors={canManageMajors}
        faculty={editingFaculty}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: departmentQueryKeys.faculties() });
          qc.invalidateQueries({ queryKey: departmentQueryKeys.majors() });
        }}
      />

      {/* Confirmation modal delete */}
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
