'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Edit2, Plus, Search, Trash2 } from 'lucide-react';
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

interface FacultyInfoViewProps {
  isAllScope: boolean;
  queryClient?: any;
}

export function FacultyInfoView({ isAllScope, queryClient }: FacultyInfoViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;

  const [search, setSearch] = useState('');
  const [isFacultyModalOpen, setIsFacultyModalOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<Faculty | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  const majorsQuery = useQuery(majorsQueryOptions());
  const majors = majorsQuery.data ?? [];

  // Filter faculties by search
  const filteredFaculties = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return faculties;
    }
    return faculties.filter(
      (f) => f.name.toLowerCase().includes(q) || f.code.toLowerCase().includes(q),
    );
  }, [faculties, search]);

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

        {isAllScope && (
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
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-slate-500" />
            <span>Danh sách các Khoa</span>
          </div>
          <span className="text-[11px] font-normal text-slate-500">
            Tổng số: {filteredFaculties.length} khoa
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th scope="col" className="w-14 px-4 py-3 text-center">
                  STT
                </th>
                <th scope="col" className="w-32 px-4 py-3">
                  Mã Khoa
                </th>
                <th scope="col" className="px-4 py-3">
                  Tên Khoa
                </th>
                <th scope="col" className="w-44 px-4 py-3 text-center">
                  Số ngành trực thuộc
                </th>
                {isAllScope && (
                  <th scope="col" className="w-28 px-4 py-3 text-center">
                    Thao tác
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800 dark:divide-slate-800 dark:text-slate-200">
              {facultiesQuery.isLoading ? (
                <TableRowsSkeleton columns={isAllScope ? 5 : 4} rows={4} />
              ) : filteredFaculties.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAllScope ? 5 : 4}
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
                      {isAllScope && (
                        <td className="px-4 py-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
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

      {/* Edit / Create Faculty Modal */}
      <FacultyModal
        faculty={editingFaculty}
        isOpen={isFacultyModalOpen}
        onClose={() => {
          setIsFacultyModalOpen(false);
          setEditingFaculty(null);
        }}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: departmentQueryKeys.faculties() });
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(deletingFaculty)}
        title="Xóa Khoa"
        description={`Bạn có chắc chắn muốn xóa khoa "${deletingFaculty?.name}" (${deletingFaculty?.code})? Hành động này không thể hoàn tác.`}
        confirmText="Xác nhận xóa"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleDeleteFaculty}
        onClose={() => setDeletingFaculty(null)}
      />
    </div>
  );
}
