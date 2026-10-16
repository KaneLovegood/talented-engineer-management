'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, Search, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';

import { deleteFaculty } from '../api/departments.api';
import {
  departmentQueryKeys,
  facultiesQueryOptions,
  lecturersQueryOptions,
} from '../hooks/departments.queries';
import type { Faculty } from '../types/departments.types';
import { FacultyModal } from './faculty-modal';

interface FacultyLecturersViewProps {
  isAllScope: boolean;
  queryClient?: any;
  userRoleCodes: readonly string[];
}

const ROLE_LABELS: Record<string, string> = {
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Đại diện Phòng Đào tạo',
  FACULTY_ADMINISTRATOR: 'Giáo vụ Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách KSTN',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên toàn trường',
};

export function FacultyLecturersView({ isAllScope, queryClient }: FacultyLecturersViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;
  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [isFacultyModalOpen, setIsFacultyModalOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [deletingFaculty, setDeletingFaculty] = useState<Faculty | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const facultiesQuery = useQuery(facultiesQueryOptions());
  const faculties = facultiesQuery.data ?? [];

  useEffect(() => {
    if (!isAllScope && selectedFacultyCode === 'ALL' && faculties.length > 0) {
      setSelectedFacultyCode(faculties[0]?.code ?? '');
    }
  }, [isAllScope, selectedFacultyCode, faculties]);

  // If not ALL scope, select first faculty by default
  const effectiveFacultyCode = useMemo(() => {
    if (selectedFacultyCode !== 'ALL') {
      return selectedFacultyCode;
    }
    if (isAllScope) {
      return undefined;
    }
    return faculties[0]?.code;
  }, [selectedFacultyCode, isAllScope, faculties]);

  const lecturersQuery = useQuery(
    lecturersQueryOptions({
      facultyCode: effectiveFacultyCode,
      limit: 20,
      page,
      search: search.trim() || undefined,
    }),
  );

  const lecturersData = lecturersQuery.data;
  const lecturers = lecturersData?.items ?? [];
  const pagination = lecturersData?.pagination;

  const handleDeleteFaculty = async () => {
    if (!deletingFaculty) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteFaculty(deletingFaculty.code);
      toast.success(`Đã xóa khoa ${deletingFaculty.code}`);
      qc.invalidateQueries({ queryKey: departmentQueryKeys.faculties() });
      setDeletingFaculty(null);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Không thể xóa khoa');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Filter & Action Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Building2 className="size-4 text-slate-500" />
            <span>Khoa:</span>
          </div>
          <select
            value={selectedFacultyCode}
            onChange={(e) => {
              setSelectedFacultyCode(e.target.value);
              setPage(1);
            }}
            className="h-8.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 shadow-xs focus:border-slate-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {isAllScope && <option value="ALL">Toàn trường (Tất cả các khoa)</option>}
            {faculties.map((f) => (
              <option key={f.code} value={f.code}>
                {f.name} ({f.code})
              </option>
            ))}
          </select>

          {isAllScope && selectedFacultyCode !== 'ALL' && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  const f = faculties.find((item) => item.code === selectedFacultyCode);
                  if (f) {
                    setEditingFaculty(f);
                    setIsFacultyModalOpen(true);
                  }
                }}
              >
                Sửa khoa
              </Button>
              <Button
                variant="destructive"
                size="xs"
                onClick={() => {
                  const f = faculties.find((item) => item.code === selectedFacultyCode);
                  if (f) {
                    setDeletingFaculty(f);
                  }
                }}
              >
                <Trash2 className="size-3" />
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-60">
            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm kiếm cán bộ, GV..."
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
              className="gap-1 text-xs"
            >
              <Plus className="size-3.5" />
              Thêm Khoa
            </Button>
          )}
        </div>
      </div>

      {/* Lecturer Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
          <span>Danh sách Cán bộ & Giảng viên</span>
          <span className="text-[11px] font-normal text-slate-500">
            Tổng cộng: {pagination?.total ?? 0} nhân sự
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="border-b border-slate-200 bg-slate-50/40 text-[11px] font-medium tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/20">
              <tr>
                <th className="w-12 px-3.5 py-2.5 text-center">STT</th>
                <th className="px-3.5 py-2.5">Mã GV / Cán bộ</th>
                <th className="px-3.5 py-2.5">Họ và tên</th>
                <th className="px-3.5 py-2.5">Email</th>
                <th className="px-3.5 py-2.5">Khoa</th>
                <th className="px-3.5 py-2.5">Ngành</th>
                <th className="px-3.5 py-2.5">Chức vụ / Vai trò</th>
                <th className="px-3.5 py-2.5 text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {lecturersQuery.isLoading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Đang tải danh sách giảng viên...
                  </td>
                </tr>
              ) : lecturers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Không tìm thấy giảng viên hoặc cán bộ nào phù hợp.
                  </td>
                </tr>
              ) : (
                lecturers.map((lecturer, idx) => (
                  <tr key={lecturer.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-3.5 py-2.5 text-center text-slate-400">
                      {(page - 1) * 20 + idx + 1}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                      {lecturer.institutionalCode}
                    </td>
                    <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {lecturer.name}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {lecturer.email}
                    </td>
                    <td className="px-3.5 py-2.5">{lecturer.facultyCodes?.join(', ') || '-'}</td>
                    <td className="px-3.5 py-2.5">{lecturer.majorCodes?.join(', ') || '-'}</td>
                    <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">
                      {ROLE_LABELS[lecturer.role] ?? lecturer.role}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          lecturer.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {lecturer.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Minimalist Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800">
            <span>
              Trang {pagination.page} / {pagination.totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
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

      <ConfirmationModal
        isOpen={Boolean(deletingFaculty)}
        onClose={() => setDeletingFaculty(null)}
        onConfirm={handleDeleteFaculty}
        title="Xóa Khoa"
        description={`Bạn có chắc chắn muốn xóa khoa ${deletingFaculty?.name} (${deletingFaculty?.code}) không?`}
        variant="danger"
        confirmText="Xóa khoa"
        isLoading={isDeleting}
      />
    </div>
  );
}
