'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpDown, Building2, ChevronDown, ChevronUp, Plus, Search, Trash2 } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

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

type LecturerSortField = 'code' | 'name' | 'email' | 'faculty' | 'major' | 'role' | 'status';

export function FacultyLecturersView({ isAllScope, queryClient }: FacultyLecturersViewProps) {
  const hookQueryClient = useQueryClient();
  const qc = queryClient ?? hookQueryClient;
  const [selectedFacultyCode, setSelectedFacultyCode] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortField, setSortField] = useState<LecturerSortField>('code');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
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
      limit: pageSize,
      page,
      search: search.trim() || undefined,
    }),
  );

  const lecturersData = lecturersQuery.data;
  const lecturers = lecturersData?.items ?? [];
  const pagination = lecturersData?.pagination;

  const handleSort = (field: LecturerSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: LecturerSortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  const sortedLecturers = useMemo(() => {
    return [...lecturers].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'code') {
        cmp = (a.institutionalCode || '').localeCompare(b.institutionalCode || '', 'vi');
      } else if (sortField === 'name') {
        cmp = (a.name || '').localeCompare(b.name || '', 'vi');
      } else if (sortField === 'email') {
        cmp = (a.email || '').localeCompare(b.email || '');
      } else if (sortField === 'faculty') {
        const fA = (a.facultyCodes || []).join(', ');
        const fB = (b.facultyCodes || []).join(', ');
        cmp = fA.localeCompare(fB, 'vi');
      } else if (sortField === 'major') {
        const mA = (a.majorCodes || []).join(', ');
        const mB = (b.majorCodes || []).join(', ');
        cmp = mA.localeCompare(mB, 'vi');
      } else if (sortField === 'role') {
        const rA = ROLE_LABELS[a.role] ?? a.role;
        const rB = ROLE_LABELS[b.role] ?? b.role;
        cmp = rA.localeCompare(rB, 'vi');
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [lecturers, sortField, sortDirection]);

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
            {isAllScope && <option value="ALL">Tất cả các khoa</option>}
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
      <div
        className={`relative overflow-hidden rounded-lg border border-slate-200 bg-white transition-opacity duration-200 dark:border-slate-800 dark:bg-slate-900 ${
          lecturersQuery.isFetching ? 'opacity-90' : 'opacity-100'
        }`}
      >
        {lecturersQuery.isFetching && (
          <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
        )}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
          <span>Danh sách Cán bộ & Giảng viên</span>
          <span className="text-[11px] font-normal text-slate-500">
            Tổng cộng: {pagination?.total ?? 0} nhân sự
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th className="w-12 px-4 py-3.5 text-center">STT</th>
                <th
                  scope="col"
                  onClick={() => handleSort('code')}
                  className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  Mã GV / Cán bộ {renderSortIcon('code')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('name')}
                  className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  Họ và tên {renderSortIcon('name')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('email')}
                  className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  Email {renderSortIcon('email')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('faculty')}
                  className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  Khoa {renderSortIcon('faculty')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('major')}
                  className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  Ngành {renderSortIcon('major')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('role')}
                  className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  Chức vụ / Vai trò {renderSortIcon('role')}
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('status')}
                  className="group cursor-pointer px-4 py-3.5 text-center select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  Trạng thái {renderSortIcon('status')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {lecturersQuery.isLoading && lecturers.length === 0 ? (
                <TableRowsSkeleton columns={8} rows={pageSize} />
              ) : sortedLecturers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Không tìm thấy giảng viên hoặc cán bộ nào phù hợp.
                  </td>
                </tr>
              ) : (
                sortedLecturers.map((lecturer, idx) => (
                  <tr key={lecturer.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                      {lecturer.institutionalCode}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                      {lecturer.name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                      {lecturer.email}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                      {lecturer.facultyCodes?.join(', ') || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                      {lecturer.majorCodes?.join(', ') || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                      {ROLE_LABELS[lecturer.role] ?? lecturer.role}
                    </td>
                    <td className="px-4 py-3.5 text-center">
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

        {/* Pagination */}
        {pagination && (
          <Pagination
            page={page}
            totalPages={pagination.totalPages}
            totalItems={pagination.total}
            itemLabel="nhân sự"
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
            onPageChange={setPage}
            className="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
          />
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
