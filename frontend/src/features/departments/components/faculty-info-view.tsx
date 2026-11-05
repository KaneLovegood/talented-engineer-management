'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import { deleteFaculty } from '../api/departments.api';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  majorsQueryOptions,
} from '../hooks/departments.queries';
import type { Faculty } from '../types/departments.types';
import { FacultyModal } from './faculty-modal';
import { MajorModal } from './major-modal';

interface FacultyInfoViewProps {
  canManage?: boolean;
  canManageMajors?: boolean;
  isAllScope: boolean;
  isFacultyScope?: boolean;
  queryClient?: any;
  userFacultyCodes?: readonly string[];
}

export function FacultyInfoView({
  canManage = false,
  canManageMajors = false,
  isAllScope,
  queryClient,
  userFacultyCodes,
}: FacultyInfoViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;

  const [search, setSearch] = useState('');
  const [isFacultyModalOpen, setIsFacultyModalOpen] = useState(false);
  const [isMajorModalOpen, setIsMajorModalOpen] = useState(false);
  const [creatingMajorFor, setCreatingMajorFor] = useState<Faculty | null>(null);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<Faculty | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const majorsQuery = useQuery(majorsQueryOptions());
  const majors = majorsQuery.data ?? [];
  const hasActions = canManage || canManageMajors;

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

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã hoặc tên khoa..."
            className="h-8.5 pl-8 text-xs"
          />
        </div>

        {canManage && (
          <Button
            size="sm"
            onClick={() => {
              setEditingFaculty(null);
              setIsFacultyModalOpen(true);
            }}
            className="gap-1.5 text-xs font-semibold"
          >
            <Plus className="size-3.5" />
            Thêm Khoa mới
          </Button>
        )}
      </div>

      {/* Faculties Table */}
      <div
        className={`relative overflow-hidden rounded-lg border border-slate-200 bg-white transition-opacity duration-200 dark:border-slate-800 dark:bg-slate-900 ${
          facultiesQuery.isFetching ? 'opacity-90' : 'opacity-100'
        }`}
      >
        {facultiesQuery.isFetching && (
          <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th className="w-14 px-4 py-3.5 text-center">STT</th>
                <th className="w-28 px-4 py-3.5">Mã Khoa</th>
                <th className="px-4 py-3.5">Tên Khoa</th>
                <th className="w-36 px-4 py-3.5 text-center">Số Ngành</th>
                {hasActions && <th className="w-52 px-4 py-3.5 text-center">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {facultiesQuery.isLoading ? (
                <TableRowsSkeleton columns={hasActions ? 5 : 4} rows={5} />
              ) : filteredFaculties.length === 0 ? (
                <tr>
                  <td
                    colSpan={hasActions ? 5 : 4}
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
                      {hasActions && (
                        <td className="px-4 py-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {canManageMajors && (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => {
                                  setCreatingMajorFor(faculty);
                                  setIsMajorModalOpen(true);
                                }}
                                className="h-7 px-2 text-blue-700 hover:bg-blue-50 hover:text-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/40"
                                title={`Thêm ngành thuộc ${faculty.name}`}
                              >
                                <Plus className="size-3.5" />
                                <span className="ml-1 text-[11px]">Thêm ngành</span>
                              </Button>
                            )}
                            {canManage && (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => {
                                  setEditingFaculty(faculty);
                                  setIsFacultyModalOpen(true);
                                }}
                                className="h-7 px-2 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                                title="Chỉnh sửa khoa"
                              >
                                <Edit2 className="size-3.5" />
                                <span className="ml-1 text-[11px]">Sửa</span>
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
                      )}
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
        faculty={editingFaculty}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: departmentQueryKeys.faculties() });
        }}
      />

      <MajorModal
        faculties={creatingMajorFor ? [creatingMajorFor] : []}
        isOpen={isMajorModalOpen}
        selectedFacultyCode={creatingMajorFor?.code}
        onClose={() => {
          setIsMajorModalOpen(false);
          setCreatingMajorFor(null);
        }}
        onSuccess={() => {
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
