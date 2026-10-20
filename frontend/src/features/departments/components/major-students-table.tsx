'use client';

import { ArrowUpDown, ChevronDown, ChevronUp, Pencil, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';

import type { Major, Student } from '../types/departments.types';

export interface MajorStudentsTableProps {
  activeMajor: Major | null;
  canManage?: boolean;
  students: Student[];
  isLoading: boolean;
  isFetching?: boolean;
  pagination?: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
}

type StudentSortField =
  | 'studentCode'
  | 'fullName'
  | 'cohort'
  | 'className'
  | 'dateOfBirth'
  | 'gender'
  | 'placeOfBirth'
  | 'phone';

export function formatStudentCohort(student: {
  className?: string | null;
  cohort?: string | null;
  studentCode?: string | null;
}): string {
  if (student.className?.trim()) {
    const match =
      student.className.match(/(?:DH)?[A-Z]+(\d{2})/i) ||
      student.className.match(/K(\d+)/i) ||
      student.className.match(/^(\d{2})/);
    if (match?.[1]) {
      return `K${match[1]}`;
    }
  }
  if (student.cohort?.trim()) {
    const raw = student.cohort.trim().toUpperCase();
    const normalized = raw.startsWith('K') ? raw : `K${raw}`;
    if (student.studentCode?.trim() && /^\d{2}/.test(student.studentCode.trim())) {
      const yr = parseInt(student.studentCode.trim().slice(0, 2), 10);
      if (yr >= 15 && yr <= 35 && normalized === `K${yr}`) {
        return `K${yr - 4}`;
      }
    }
    return normalized;
  }
  if (student.studentCode?.trim()) {
    const prefix = student.studentCode.trim().slice(0, 2);
    if (/^\d{2}$/.test(prefix)) {
      const yr = parseInt(prefix, 10);
      if (yr >= 15 && yr <= 35) {
        return `K${yr - 4}`;
      }
      return `K${prefix}`;
    }
  }
  return '-';
}

export function MajorStudentsTable({
  activeMajor,
  canManage = true,
  students,
  isLoading,
  isFetching,
  pagination,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onEditStudent,
  onDeleteStudent,
}: MajorStudentsTableProps) {
  const [sortField, setSortField] = useState<StudentSortField>('studentCode');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (field: StudentSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: StudentSortField) => {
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

  const sortedStudents = useMemo(() => {
    return [...students].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'studentCode') {
        cmp = a.studentCode.localeCompare(b.studentCode, 'vi');
      } else if (sortField === 'fullName') {
        cmp = a.fullName.localeCompare(b.fullName, 'vi');
      } else if (sortField === 'cohort') {
        cmp = formatStudentCohort(a).localeCompare(formatStudentCohort(b), 'vi');
      } else if (sortField === 'className') {
        cmp = (a.className || '').localeCompare(b.className || '', 'vi');
      } else if (sortField === 'dateOfBirth') {
        cmp = (a.dateOfBirth || '').localeCompare(b.dateOfBirth || '');
      } else if (sortField === 'gender') {
        cmp = (a.gender || '').localeCompare(b.gender || '', 'vi');
      } else if (sortField === 'placeOfBirth') {
        cmp = (a.placeOfBirth || '').localeCompare(b.placeOfBirth || '', 'vi');
      } else if (sortField === 'phone') {
        cmp = (a.phone || '').localeCompare(b.phone || '');
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [students, sortField, sortDirection]);

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-slate-200 bg-white transition-opacity duration-200 dark:border-slate-800 dark:bg-slate-900 ${
        isFetching ? 'opacity-90' : 'opacity-100'
      }`}
    >
      {isFetching && (
        <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
            <tr>
              <th className="w-12 px-4 py-3.5 text-center">STT</th>
              <th
                scope="col"
                onClick={() => handleSort('studentCode')}
                className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                MSSV {renderSortIcon('studentCode')}
              </th>
              <th
                scope="col"
                onClick={() => handleSort('fullName')}
                className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                Họ tên {renderSortIcon('fullName')}
              </th>
              <th
                scope="col"
                onClick={() => handleSort('cohort')}
                className="group cursor-pointer px-4 py-3.5 text-center select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                Khóa {renderSortIcon('cohort')}
              </th>
              <th
                scope="col"
                onClick={() => handleSort('className')}
                className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                Lớp {renderSortIcon('className')}
              </th>
              <th
                scope="col"
                onClick={() => handleSort('dateOfBirth')}
                className="group cursor-pointer px-4 py-3.5 text-center select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                Năm sinh {renderSortIcon('dateOfBirth')}
              </th>
              <th
                scope="col"
                onClick={() => handleSort('gender')}
                className="group cursor-pointer px-4 py-3.5 text-center select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                Giới tính {renderSortIcon('gender')}
              </th>
              <th
                scope="col"
                onClick={() => handleSort('placeOfBirth')}
                className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                Quê Quán {renderSortIcon('placeOfBirth')}
              </th>
              <th
                scope="col"
                onClick={() => handleSort('phone')}
                className="group cursor-pointer px-4 py-3.5 select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              >
                Số điện thoại {renderSortIcon('phone')}
              </th>
              {canManage && (
                <th scope="col" className="px-4 py-3.5 text-center">
                  Thao tác
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading && students.length === 0 ? (
              <TableRowsSkeleton columns={canManage ? 10 : 9} rows={pageSize} />
            ) : sortedStudents.length === 0 ? (
              <tr>
                <td colSpan={canManage ? 10 : 9} className="py-8 text-center text-slate-400">
                  {students.length === 0
                    ? 'Chưa có sinh viên nào trong ngành này.'
                    : 'Không tìm thấy sinh viên nào.'}
                </td>
              </tr>
            ) : (
              sortedStudents.map((student, idx) => (
                <tr key={student.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                  <td className="px-4 py-3.5 text-center text-xs text-slate-400">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                    {student.studentCode}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                    {student.fullName}
                  </td>
                  <td className="px-4 py-3.5 text-center font-medium text-slate-700 dark:text-slate-300">
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                      {formatStudentCohort(student)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-slate-700 dark:text-slate-300">
                    {student.className || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-center text-slate-600 dark:text-slate-400">
                    {student.dateOfBirth || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-center text-slate-600 dark:text-slate-400">
                    {student.gender || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                    {student.placeOfBirth || '-'}
                  </td>
                  <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                    {student.phone || '-'}
                  </td>
                  {canManage && (
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          title="Sửa"
                          onClick={() => onEditStudent(student)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Xóa"
                          onClick={() => onDeleteStudent(student)}
                          className="rounded p-1 text-red-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination with page size selection */}
      {pagination && (
        <Pagination
          page={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          itemLabel="sinh viên"
          pageSize={pageSize}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={onPageSizeChange}
          onPageChange={onPageChange}
          className="border-t border-slate-100 px-4 py-3 dark:border-slate-800"
        />
      )}
    </div>
  );
}
